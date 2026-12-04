import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, func
from sqlmodel import Session, SQLModel, select

from app.main import create_app
from app.models import Customer
from app.seed import seed_customers_if_empty


def test_500_record_infinite_batches_without_count_queries(test_engine):
    statements = []

    def capture(_connection, _cursor, statement, _parameters, _context, _many):
        statements.append(statement)

    with TestClient(create_app(test_engine, seed_count=500)) as client:
        event.listen(test_engine, "before_cursor_execute", capture)
        try:
            ids = []
            for skip in range(0, 550, 50):
                response = client.post(
                    "/api/customers/grid",
                    json={
                        "loadOptions": {
                            "skip": skip,
                            "take": 50,
                            "requireTotalCount": False,
                        }
                    },
                )
                assert response.status_code == 200
                body = response.json()
                assert set(body) == {"data"}
                assert len(body["data"]) == (50 if skip < 500 else 0)
                ids.extend(record["id"] for record in body["data"])
            assert ids == list(range(1, 501))
            assert not any("count(" in statement.lower() for statement in statements)
        finally:
            event.remove(test_engine, "before_cursor_execute", capture)


def test_infinite_filtered_summaries_describe_all_matches(test_engine):
    with TestClient(create_app(test_engine, seed_count=500)) as client:
        for skip, expected in [
            (0, list(range(1, 51))),
            (50, list(range(51, 76))),
            (100, []),
        ]:
            response = client.post(
                "/api/customers/grid",
                json={
                    "loadOptions": {
                        "skip": skip,
                        "take": 50,
                        "filter": ["id", "<=", 75],
                        "requireTotalCount": False,
                        "totalSummary": [{"selector": "id", "summaryType": "count"}],
                    }
                },
            )
            assert response.status_code == 200
            body = response.json()
            assert "totalCount" not in body
            assert body["summary"] == [75]
            assert [record["id"] for record in body["data"]] == expected


def test_infinite_sorting_uses_id_to_break_ties(test_engine):
    with TestClient(create_app(test_engine, seed_count=500)) as client:
        with Session(test_engine) as session:
            expected = sorted(
                session.exec(select(Customer)).all(),
                key=lambda row: (row.country.lower(), row.name.lower(), row.id),
            )
        ids = []
        for skip in range(0, 500, 50):
            response = client.post(
                "/api/customers/grid",
                json={
                    "loadOptions": {
                        "skip": skip,
                        "take": 50,
                        "sort": [
                            {"selector": "country", "desc": False},
                            {"selector": "name", "desc": False},
                        ],
                    }
                },
            )
            assert response.status_code == 200
            ids.extend(record["id"] for record in response.json()["data"])
        assert ids == [row.id for row in expected]


def test_seed_count_preserves_existing_records(test_engine):
    SQLModel.metadata.create_all(test_engine)
    with Session(test_engine) as session:
        assert seed_customers_if_empty(session, 100) == 100
        assert seed_customers_if_empty(session, 500) == 0
        assert session.exec(select(func.count(Customer.id))).one() == 100


@pytest.mark.parametrize("count", [0, -1, 100_001, True, 1.5])
def test_invalid_seed_count_is_rejected(test_engine, count):
    SQLModel.metadata.create_all(test_engine)
    with Session(test_engine) as session:
        with pytest.raises(ValueError, match="Seed count"):
            seed_customers_if_empty(session, count)
