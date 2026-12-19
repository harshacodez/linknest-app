from types import SimpleNamespace

import pytest

from app.helpers import google_identity
from app.routers import payment
from tests.conftest import sign_up


def make_collection(client, **extra):
    response = client.post("/collections/", json={"name": "Reading", **extra})
    assert response.status_code == 201, response.text
    return response.json()


def test_requires_login(new_client):
    anonymous = new_client()
    assert anonymous.get("/auth/me").status_code == 401
    assert anonymous.get("/links/").status_code == 401
    assert (
        anonymous.post("/payments/create-order", json={"plan_id": "pro_monthly"}).status_code == 401
    )


def test_save_a_link_into_a_collection(client):
    collection = make_collection(client)
    link = client.post(
        "/links/",
        json={
            "url": "https://example.com/post",
            "title": "A post",
            "collection_id": collection["id"],
        },
    )
    assert link.status_code == 200, link.text

    page = client.get("/links/", params={"collection_id": collection["id"]}).json()
    assert page["total"] == 1
    assert page["items"][0]["title"] == "A post"


def test_search_ranks_title_matches_first(client):
    for path, title in (
        ("postgres", "Database notes"),
        ("a", "Tuning Postgres"),
        ("b", "Postgres indexes"),
        ("c", "Sourdough starter"),
    ):
        client.post("/links/", json={"url": f"https://example.com/{path}", "title": title})
    page = client.get("/links/", params={"search_query": "postgres"}).json()
    assert [item["title"] for item in page["items"]] == [
        "Postgres indexes",
        "Tuning Postgres",
        "Database notes",
    ]


def test_private_collection_stays_private(client, new_client):
    collection = make_collection(client)
    url = f"/api/public/collections/{collection['id']}"
    visitor = new_client()
    assert visitor.get(url).status_code == 403

    shared = client.patch(f"/collections/{collection['id']}/sharing", json={"is_public": True})
    assert shared.status_code == 200, shared.text
    assert visitor.get(url).status_code == 200


def test_users_cannot_read_each_others_collections(client, new_client):
    collection = make_collection(client)
    other = new_client()
    sign_up(other, "grace")
    assert other.get(f"/collections/{collection['id']}").status_code in (403, 404)
    assert other.get("/links/").json()["total"] == 0


@pytest.mark.parametrize(
    "claims, status",
    [
        (
            {"aud": "someone-elses-client", "email": "ada@example.com", "email_verified": "true"},
            401,
        ),
        (
            {
                "aud": "test-client.apps.googleusercontent.com",
                "email": "new@example.com",
                "email_verified": "true",
            },
            200,
        ),
    ],
)
def test_google_sign_in_only_trusts_our_own_tokens(new_client, monkeypatch, claims, status):
    monkeypatch.setattr(
        google_identity.requests,
        "get",
        lambda *a, **k: SimpleNamespace(ok=True, json=lambda: claims),
    )
    response = new_client().post("/auth/google/initiate", json={"accessToken": "token"})
    assert response.status_code == status


def test_captured_order_must_match_user_and_price(client, monkeypatch):
    def capture(custom_id, value):
        body = {
            "id": "ORDER1",
            "status": "COMPLETED",
            "purchase_units": [
                {
                    "payments": {
                        "captures": [
                            {
                                "custom_id": custom_id,
                                "amount": {"currency_code": "USD", "value": value},
                            }
                        ]
                    }
                }
            ],
        }
        monkeypatch.setattr(
            payment.requests,
            "post",
            lambda *a, **k: SimpleNamespace(status_code=201, json=lambda: body),
        )
        return client.post("/payments/capture-order/ORDER1")

    monkeypatch.setattr(payment, "paypal_headers", dict)
    me = client.get("/auth/me").json()

    assert capture("someone-else:pro_yearly", "49.99").status_code == 400
    assert capture(f"{me['id']}:pro_yearly", "0.01").status_code == 400
    assert client.get("/auth/me").json()["plan"] == "free"

    assert capture(f"{me['id']}:pro_yearly", "49.99").status_code == 200
    assert client.get("/auth/me").json()["plan"] == "pro_yearly"
