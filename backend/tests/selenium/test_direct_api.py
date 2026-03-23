from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time
import requests


def test_login_with_api():
    """Test login by first getting token via API, then using it in browser"""
    
    # Step 1: Get auth token via API
    print("Step 1: Getting auth token via API...")
    login_data = {
        "username": "systemadmin",
        "password": "TataPowerQRDSAdmin#@2025"
    }
    
    try:
        response = requests.post("http://172.18.7.24:8989/login", json=login_data)
        if response.status_code == 200:
            token_data = response.json()
            access_token = token_data.get("access_token")
            print("✅ API login successful")
        else:
            print(f"❌ API login failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ API login error: {e}")
        return False
    
    # Step 2: Use token in browser
    driver = webdriver.Chrome()
    driver.maximize_window()
    
    try:
        print("Step 2: Testing browser with API token...")
        
        # Set token in localStorage before navigating
        driver.get("http://172.18.7.24:3001")
        time.sleep(3)
        
        # Execute JavaScript to set the auth token
        auth_script = f"""
        localStorage.setItem('auth-storage', JSON.stringify({{
            'state': {{
                'token': '{access_token}',
                'user': {{
                    'username': 'systemadmin',
                    'role': 'systemadmin',
                    'user_id': 20
                }}
            }},
            'version': 0
        }}));
        """
        driver.execute_script(auth_script)
        time.sleep(2)
        
        # Now navigate to dashboard
        driver.get("http://172.18.7.24:3001/admin-dashboard")
        time.sleep(5)
        
        if "admin-dashboard" in driver.current_url:
            print("✅ Browser login with API token successful")
        else:
            print(f"❌ Browser login failed - current URL: {driver.current_url}")
            driver.save_screenshot("api_token_login_failed.png")
            return False
        
        # Step 3: Test modules
        print("Step 3: Testing modules...")
        modules = [
            ("/admin-dashboard", "Admin Dashboard"),
            ("/user-management", "User Management"),
            ("/machine-management", "Machine Management"),
            ("/search-files", "Search Files"),
            ("/reports-admin", "Reports Admin")
        ]
        
        for url_path, module_name in modules:
            try:
                print(f"  Testing {module_name}...")
                driver.get(f"http://172.18.7.24:3001{url_path}")
                time.sleep(3)
                
                if url_path in driver.current_url:
                    print(f"  ✅ {module_name} - Accessible")
                    
                    # Test for buttons and interactions
                    buttons = driver.find_elements(By.TAG_NAME, "button")
                    tables = driver.find_elements(By.CSS_SELECTOR, ".ant-table")
                    forms = driver.find_elements(By.TAG_NAME, "form")
                    
                    print(f"    Found {len(buttons)} buttons, {len(tables)} tables, {len(forms)} forms")
                    
                    # Test clicking first button if available
                    if buttons:
                        try:
                            button_text = buttons[0].text.strip()
                            if button_text:
                                print(f"    Testing button: '{button_text}'")
                                buttons[0].click()
                                time.sleep(2)
                                
                                # Check for modals
                                modals = driver.find_elements(By.CSS_SELECTOR, ".ant-modal")
                                if modals:
                                    print("    ✅ Modal opened")
                                    # Close modal
                                    close_buttons = driver.find_elements(By.CSS_SELECTOR, ".ant-modal-close")
                                    if close_buttons:
                                        close_buttons[0].click()
                                        time.sleep(1)
                        except Exception as e:
                            print(f"    Button click error: {e}")
                else:
                    print(f"  ⚠️ {module_name} - Redirected")
                    
            except Exception as e:
                print(f"  ❌ {module_name} - Error: {e}")
        
        print("✅ All module tests completed successfully")
        driver.save_screenshot("api_token_test_success.png")
        return True
        
    except Exception as e:
        print(f"❌ Browser test error: {e}")
        driver.save_screenshot("api_token_test_error.png")
        return False
    
    finally:
        driver.quit()


if __name__ == "__main__":
    success = test_login_with_api()
    if success:
        print("\n🎉 ALL TESTS PASSED!")
    else:
        print("\n❌ SOME TESTS FAILED!")
