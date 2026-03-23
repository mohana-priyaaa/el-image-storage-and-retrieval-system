import requests
import time

BASE_URL = "http://172.18.7.24:3001"

def test_machine_status_api_speed():
    start = time.time()

    response = requests.get(f"{BASE_URL}/api/machinestatus/el")

    end = time.time()
    response_time = end - start

    print("Response Time:", response_time)

    assert response.status_code == 200
    assert response_time < 3   # API should respond within 3 seconds