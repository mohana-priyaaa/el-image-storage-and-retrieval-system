import time
from selenium import webdriver
from selenium.webdriver.common.by import By
from webdriver_manager.chrome import ChromeDriverManager
from selenium.webdriver.chrome.service import Service


def test_login():

    driver = webdriver.Chrome(service=Service(ChromeDriverManager().install()))

    driver.get("http://172.18.7.24:3001")

    driver.maximize_window()

    driver.find_element(By.NAME,"username").send_keys("superadmin")
    driver.find_element(By.NAME,"password").send_keys("superadmin")

    driver.find_element(By.XPATH,"//button").click()

    time.sleep(3)

    assert "dashboard" in driver.current_url.lower()

    driver.quit()