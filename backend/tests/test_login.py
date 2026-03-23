from selenium import webdriver
from selenium.webdriver.common.by import By
from webdriver_manager.chrome import ChromeDriverManager
from selenium.webdriver.chrome.service import Service
import time


def test_homepage():

    service = Service(ChromeDriverManager().install())
    driver = webdriver.Chrome(service=service)

    driver.get("http://172.18.7.24:3001")

    time.sleep(3)

    print("Title:", driver.title)

    assert "Vite" in driver.title or driver.title != ""

    driver.quit()