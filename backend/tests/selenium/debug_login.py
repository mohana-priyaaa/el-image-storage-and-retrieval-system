from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time


def debug_login():
    driver = webdriver.Chrome()
    driver.maximize_window()
    
    try:
        print("Starting login debug...")
        driver.get("http://172.18.7.24:3001")
        time.sleep(5)
        
        print(f"Current URL after page load: {driver.current_url}")
        print(f"Page title: {driver.title}")
        
        # Find form elements
        try:
            username = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="username" i]')
            print(f"Found username input: {username.get_attribute('placeholder')}")
        except Exception as e:
            print(f"Could not find username input: {e}")
            return
        
        try:
            password = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
            print(f"Found password input: {password.get_attribute('type')}")
        except Exception as e:
            print(f"Could not find password input: {e}")
            return
        
        try:
            submit_button = driver.find_element(By.XPATH, "//button[@type='submit']")
            print(f"Found submit button: {submit_button.text}")
        except Exception as e:
            print(f"Could not find submit button: {e}")
            return
        
        # Fill form
        username.clear()
        username.send_keys("systemadmin")
        print("Entered username")
        
        password.clear()
        password.send_keys("TataPowerQRDSAdmin#@2025")
        print("Entered password")
        
        submit_button.click()
        print("Clicked submit button")
        
        # Wait and check results
        print("Waiting for login response...")
        time.sleep(10)
        
        print(f"URL after login attempt: {driver.current_url}")
        print(f"Page title after login: {driver.title}")
        
        # Check for error messages
        try:
            error_elements = driver.find_elements(By.CSS_SELECTOR, '.ant-alert-error, .ant-message-error, [class*="error"]')
            if error_elements:
                for error in error_elements:
                    print(f"Error message found: {error.text}")
            else:
                print("No error messages found")
        except:
            print("Could not check for error messages")
        
        # Check page source for any indicators
        if "login" in driver.current_url.lower():
            print("Still on login page - login may have failed")
            driver.save_screenshot("debug_login_failed.png")
        else:
            print("Login appears successful - redirected from login page")
            driver.save_screenshot("debug_login_success.png")
        
    except Exception as e:
        print(f"Debug login error: {e}")
        driver.save_screenshot("debug_error.png")
    
    finally:
        time.sleep(5)
        driver.quit()


if __name__ == "__main__":
    debug_login()
