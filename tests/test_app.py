
import pytest
import app as aquawatch


@pytest.fixture
def client(tmp_path, monkeypatch):

    monkeypatch.setattr(
        aquawatch,
        "DATABASE",
        str(tmp_path / "test.db")
    )

    aquawatch.app.config["TESTING"] = True

    aquawatch.initialize_database()

    with aquawatch.app.test_client() as client:
        yield client


def test_home_page(client):
    response = client.get("/")
    assert response.status_code == 200


def test_safe_reading(client):

    response = client.post(
        "/api/readings",
        json={"ph": 7.2, "turbidity": 2.5}
    )

    assert response.status_code == 201
    assert response.json["status"] == "Safe"


def test_unsafe_reading(client):

    response = client.post(
        "/api/readings",
        json={"ph": 9.2, "turbidity": 8.0}
    )

    assert response.status_code == 201
    assert response.json["status"] == "Unsafe"


def test_invalid_reading(client):

    response = client.post(
        "/api/readings",
        json={"ph": 20, "turbidity": 2.5}
    )

    assert response.status_code == 400


def test_reading_history(client):

    client.post(
        "/api/readings",
        json={"ph": 7.2, "turbidity": 2.5}
    )

    response = client.get("/api/readings")

    assert response.status_code == 200
    assert len(response.json) == 1
