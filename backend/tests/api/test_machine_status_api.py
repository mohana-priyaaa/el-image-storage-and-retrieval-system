import requests

BASE_URL = "http://172.18.7.24:3001"

def test_get_el_machines():
    response = requests.get(f"{BASE_URL}/api/machinestatus/el")
    assert response.status_code == 200


def test_check_connection():
    response = requests.get(f"{BASE_URL}/api/machinestatus/check-connection/el")
    assert response.status_code == 200


def test_summary_api():
    response = requests.get(f"{BASE_URL}/api/machinestatus/summary/el")
    assert response.status_code == 200