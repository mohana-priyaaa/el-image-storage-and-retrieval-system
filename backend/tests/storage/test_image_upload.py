import time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service
from webdriver_manager.chrome import ChromeDriverManager


def test_image_upload():

    driver = webdriver.Chrome(service=Service(ChromeDriverManager().install()))

    driver.get("http://172.18.7.24:3001")

    driver.maximize_window()

    # LOGIN
    driver.find_element(By.NAME,"username").send_keys("superadmin")
    driver.find_element(By.NAME,"password").send_keys("superadmin")

    driver.find_element(By.XPATH,"//button").click()

    time.sleep(3)

    # OPEN IMAGE UPLOAD PAGE
    driver.get("http://172.18.7.24:3001/upload")

    time.sleep(2)

    # SELECT IMAGE
    image_path = r"D:\TPRSEL\Tata2-developement-pro3\Tata2\backend\test_images\sample.jpg"

    driver.find_element(By.ID,"file-upload").send_keys(image_path)

    # CLICK UPLOAD BUTTON
    driver.find_element(By.ID,"upload-btn").click()

    time.sleep(3)

    # VERIFY SUCCESS MESSAGE
    assert "Upload successful" in driver.page_source

    driver.quit()