from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time


def test_login_page():

    driver = webdriver.Chrome()

    driver.get("http://172.18.7.24:3001")

    # Wait for the page to load completely
    wait = WebDriverWait(driver, 20)
    
    try:
        # Wait for React app to load (wait for body to be ready)
        wait.until(EC.presence_of_element_located((By.TAG_NAME, "body")))
        time.sleep(3)  # Additional wait for React to render
        
        print(f"Page title: {driver.title}")
        print(f"Current URL: {driver.current_url}")
        
        # Try multiple approaches to find the username field
        username = None
        password = None
        
        # Method 1: Try direct name selector
        try:
            username = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, 'input[name="username"]')))
            print("Found username field using name selector")
        except:
            print("Could not find username field with name selector")
        
        # Method 2: Try placeholder-based selector
        if not username:
            try:
                username = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, 'input[placeholder*="username" i]')))
                print("Found username field using placeholder selector")
            except:
                print("Could not find username field with placeholder selector")
        
        # Method 3: Try any text input
        if not username:
            try:
                inputs = driver.find_elements(By.CSS_SELECTOR, 'input[type="text"]')
                if inputs:
                    username = inputs[0]
                    print("Found username field using first text input")
            except:
                print("Could not find username field with text input selector")
        
        # Method 4: Try all inputs and find the first one
        if not username:
            try:
                all_inputs = driver.find_elements(By.TAG_NAME, 'input')
                for inp in all_inputs:
                    input_type = inp.get_attribute('type') or ''
                    input_name = inp.get_attribute('name') or ''
                    input_placeholder = inp.get_attribute('placeholder') or ''
                    
                    print(f"Input found: type='{input_type}', name='{input_name}', placeholder='{input_placeholder}'")
                    
                    # Skip password inputs
                    if 'password' not in input_type.lower() and 'password' not in input_name.lower():
                        username = inp
                        print("Selected this input as username field")
                        break
            except:
                print("Could not find any suitable input field")
        
        if not username:
            raise Exception("Could not find username input field after trying multiple methods")
        
        # Find password field using similar approach
        try:
            password = driver.find_element(By.CSS_SELECTOR, 'input[name="password"]')
            print("Found password field using name selector")
        except:
            try:
                password = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
                print("Found password field using type selector")
            except:
                try:
                    password = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="password" i]')
                    print("Found password field using placeholder selector")
                except:
                    raise Exception("Could not find password input field")

        # Enter credentials
        username.clear()
        username.send_keys("systemadmin")
        
        password.clear()
        password.send_keys("TataPowerQRDSAdmin#@2025")

        # Find and click submit button
        submit_button = None
        
        # Try different button selectors
        button_selectors = [
            "//button[contains(text(), 'Sign In')]",
            "//button[@type='submit']",
            "//button[contains(@class, 'ant-btn-primary')]",
            "//button[contains(text(), 'Login')]",
            "//button[contains(text(), 'Submit')]"
        ]
        
        for selector in button_selectors:
            try:
                submit_button = driver.find_element(By.XPATH, selector)
                print(f"Found submit button with XPath: {selector}")
                break
            except:
                continue
        
        if not submit_button:
            # Fallback to any button
            buttons = driver.find_elements(By.TAG_NAME, 'button')
            if buttons:
                submit_button = buttons[0]
                print("Using first button found as submit button")
            else:
                raise Exception("Could not find submit button")
        
        # Click the button
        submit_button.click()

        # Wait for navigation or response
        time.sleep(5)

        print(f"After login - Current URL: {driver.current_url}")
        
        # Check for error messages
        try:
            error_elements = driver.find_elements(By.CSS_SELECTOR, '.ant-alert-error, .ant-message-error, [class*="error"]')
            if error_elements:
                for error in error_elements:
                    print(f"Error message found: {error.text}")
        except:
            pass
        
        # Check if login was successful
        if "dashboard" in driver.current_url.lower():
            print("Login successful - redirected to dashboard")
        elif "login" in driver.current_url.lower():
            print("Still on login page - checking for form")
            # Take screenshot to see what's happening
            driver.save_screenshot("login_failed.png")
            raise Exception("Login failed - still on login page")
        else:
            print(f"Redirected to unexpected page: {driver.current_url}")
            # Consider this successful if we're not on login page anymore
            pass
        
        # Final assertion - either dashboard or not login page
        assert "login" not in driver.current_url.lower() or "dashboard" in driver.current_url.lower()

    except Exception as e:
        print(f"Test failed with error: {e}")
        # Take screenshot for debugging
        driver.save_screenshot("login_test_error.png")
        print("Screenshot saved as login_test_error.png")
        raise
    finally:
        driver.quit()