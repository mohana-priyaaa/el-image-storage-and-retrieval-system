from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import os


def test_image_upload():

    driver = webdriver.Chrome()
    driver.maximize_window()

    try:
        driver.get("http://172.18.7.24:3001")

        wait = WebDriverWait(driver, 15)

        # Username
        username = wait.until(
            EC.presence_of_element_located((By.ID, "login_username"))
        )
        username.send_keys("superadmin")

        # Password
        password = driver.find_element(By.ID, "login_password")
        password.send_keys("superadmin")

        # Login button
        driver.find_element(By.XPATH, "//button").click()

        # Wait after login
        wait.until(EC.presence_of_element_located((By.TAG_NAME, "body")))

        print("Login successful")

    finally:
        driver.quit()