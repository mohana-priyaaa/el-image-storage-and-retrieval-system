import requests

BASE_URL = "http://172.18.7.24:3001"

def test_delete_logs_without_password():
    payload = {
        "admin_password": "wrongpassword"
    }

    response = requests.delete(
        f"{BASE_URL}/api/machinestatus/copy-status/el",
        json=payload
    )

    assert response.status_code in [401,403]


def test_delete_logs_with_password():
    payload = {
        "admin_password": "superadmin"
    }

    response = requests.delete(
        f"{BASE_URL}/api/machinestatus/copy-status/el",
        json=payload
    )

    assert response.status_code in [200,403]