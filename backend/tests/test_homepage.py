from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager
import time


def test_homepage():

    service = Service(ChromeDriverManager().install())
    driver = webdriver.Chrome(service=service)

    # Your frontend URL
    driver.get("http://172.18.7.24:3001")

    time.sleep(3)

    print("Page Title:", driver.title)

    assert driver.title != ""

    driver.quit()