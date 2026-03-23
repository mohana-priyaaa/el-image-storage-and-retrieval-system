from locust import HttpUser, task, between


class WebsiteUser(HttpUser):

    wait_time = between(1, 3)

    host = "http://172.18.7.24:3001"


    @task
    def test_home(self):
        self.client.get("/")


    @task
    def test_login(self):

        payload = {
            "username": "superadmin",
            "password": "superadmin"
        }

        self.client.post("/login", json=payload)