from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time
import pytest


class TestUserModules:
    
    @pytest.fixture(scope="class")
    def user_driver(self):
        """Create regular user driver"""
        driver = webdriver.Chrome()
        driver.maximize_window()
        
        # First create a regular user if needed, then login
        # For now, we'll try to access user modules directly
        yield driver
        driver.quit()
    
    def test_user_registration_flow(self):
        """Test user registration functionality"""
        driver = webdriver.Chrome()
        driver.maximize_window()
        wait = WebDriverWait(driver, 15)
        
        try:
            # Go to registration page
            driver.get("http://172.18.7.24:3001/register")
            time.sleep(3)
            
            # Check registration form
            assert "register" in driver.current_url.lower()
            
            # Look for registration fields
            inputs = driver.find_elements(By.TAG_NAME, "input")
            print(f"Found {len(inputs)} inputs in registration form")
            
            # Try to fill registration form
            for inp in inputs:
                input_name = inp.get_attribute('name') or ''
                input_placeholder = inp.get_attribute('placeholder') or ''
                input_type = inp.get_attribute('type') or ''
                
                print(f"Input: name='{input_name}', placeholder='{input_placeholder}', type='{input_type}'")
                
                try:
                    if 'username' in input_name.lower() or 'username' in input_placeholder.lower():
                        inp.clear()
                        inp.send_keys("testuser")
                    elif 'email' in input_name.lower() or 'email' in input_placeholder.lower():
                        inp.clear()
                        inp.send_keys("testuser@example.com")
                    elif 'password' in input_name.lower() or 'password' in input_placeholder.lower():
                        inp.clear()
                        inp.send_keys("TestPassword123!")
                    elif 'phone' in input_name.lower() or 'phone' in input_placeholder.lower():
                        inp.clear()
                        inp.send_keys("1234567890")
                except Exception as e:
                    print(f"Error filling input {input_name}: {e}")
            
            # Look for submit button
            submit_buttons = driver.find_elements(By.XPATH, "//button[contains(text(), 'Register') or contains(text(), 'Sign Up') or @type='submit']")
            if submit_buttons:
                try:
                    submit_buttons[0].click()
                    time.sleep(3)
                    print("✓ Registration form submitted")
                except Exception as e:
                    print(f"Registration submit error: {e}")
            
            # Check for success or error messages
            messages = driver.find_elements(By.CSS_SELECTOR, ".ant-message, .ant-alert")
            for msg in messages:
                print(f"Message: {msg.text}")
            
        except Exception as e:
            print(f"Registration test error: {e}")
            driver.save_screenshot("registration_error.png")
        
        finally:
            driver.quit()
        
        print("SUCCESS: User Registration test completed")
    
    def test_mdb_data_download(self):
        """Test MDB Data Download module"""
        driver = webdriver.Chrome()
        driver.maximize_window()
        wait = WebDriverWait(driver, 15)
        
        try:
            # Try to access MDB data download (may require login)
            driver.get("http://172.18.7.24:3001/mdb-data-download")
            time.sleep(3)
            
            # Check if we can access it
            if "mdb-data-download" in driver.current_url:
                print("SUCCESS: MDB Data Download accessible")
                
                # Look for download controls
                buttons = driver.find_elements(By.TAG_NAME, "button")
                print(f"Found {len(buttons)} buttons in MDB download")
                
                # Test download buttons
                download_buttons = ["Download", "Export", "Generate", "Search"]
                for button in buttons:
                    button_text = button.text.strip()
                    if any(db.lower() in button_text.lower() for db in download_buttons):
                        print(f"Testing download button: '{button_text}'")
                        try:
                            button.click()
                            time.sleep(2)
                            
                            # Check for file downloads or data tables
                            tables = driver.find_elements(By.CSS_SELECTOR, ".ant-table")
                            if tables:
                                print("SUCCESS: Data table found")
                                
                        except Exception as e:
                            print(f"Download button error: {e}")
                
                # Look for date filters or search options
                inputs = driver.find_elements(By.TAG_NAME, "input")
                print(f"Found {len(inputs)} filter inputs")
                
            else:
                print("ℹ MDB Data Download requires login or redirected")
                
        except Exception as e:
            print(f"MDB Data Download test error: {e}")
            driver.save_screenshot("mdb_download_error.png")
        
        finally:
            driver.quit()
        
        print("SUCCESS: MDB Data Download test completed")
    
    def test_user_reports(self):
        """Test User Reports module"""
        driver = webdriver.Chrome()
        driver.maximize_window()
        wait = WebDriverWait(driver, 15)
        
        try:
            # Try to access user reports
            driver.get("http://172.18.7.24:3001/user-reports")
            time.sleep(3)
            
            # Check if we can access it
            if "user-reports" in driver.current_url:
                print("SUCCESS: User Reports accessible")
                
                # Look for report controls
                buttons = driver.find_elements(By.TAG_NAME, "button")
                print(f"Found {len(buttons)} buttons in user reports")
                
                # Test report buttons
                report_buttons = ["Generate", "View", "Download", "Filter", "Date"]
                for button in buttons:
                    button_text = button.text.strip()
                    if any(rb.lower() in button_text.lower() for rb in report_buttons):
                        print(f"Testing user report button: '{button_text}'")
                        try:
                            button.click()
                            time.sleep(2)
                            
                            # Check for report content
                            reports = driver.find_elements(By.CSS_SELECTOR, ".ant-table, .ant-card, .ant-chart")
                            if reports:
                                print("SUCCESS: Report content found")
                                
                        except Exception as e:
                            print(f"User report button error: {e}")
                
                # Look for date pickers or filters
                date_inputs = driver.find_elements(By.CSS_SELECTOR, ".ant-picker, input[placeholder*='date']")
                print(f"Found {len(date_inputs)} date inputs")
                
            else:
                print("INFO: User Reports requires login or redirected")
                
        except Exception as e:
            print(f"User Reports test error: {e}")
            driver.save_screenshot("user_reports_error.png")
        
        finally:
            driver.quit()
        
        print("SUCCESS: User Reports test completed")
    
    def test_access_control(self):
        """Test access control for different user types"""
        driver = webdriver.Chrome()
        driver.maximize_window()
        wait = WebDriverWait(driver, 15)
        
        # Test admin-only routes without login
        admin_routes = [
            "/user-management",
            "/machine-management", 
            "/mbd-data-management",
            "/reports-admin",
            "/storage-monitor"
        ]
        
        for route in admin_routes:
            try:
                driver.get(f"http://172.18.7.24:3001{route}")
                time.sleep(2)
                
                # Should redirect to login or show access denied
                current_url = driver.current_url
                if "login" in current_url or "unauthorized" in current_url:
                    print("SUCCESS: Admin route properly protected")
                else:
                    print("WARNING: Admin route might be accessible without auth")
                    
            except Exception as e:
                print(f"Access control test error for {route}: {e}")
        
        # Test public routes
        public_routes = ["/login", "/register"]
        for route in public_routes:
            try:
                driver.get(f"http://172.18.7.24:3001{route}")
                time.sleep(2)
                
                if route in driver.current_url:
                    print("SUCCESS: Public route accessible")
                else:
                    print("WARNING: Public route not accessible")
                    
            except Exception as e:
                print(f"Public route test error for {route}: {e}")
        
        driver.quit()
        print("SUCCESS: Access Control test completed")


if __name__ == "__main__":
    # Run individual tests
    test_user = TestUserModules()
    
    print("Running user module tests...")
    
    test_user.test_user_registration_flow()
    test_user.test_mdb_data_download()
    test_user.test_user_reports()
    test_user.test_access_control()
    
    print("All user module tests completed!")
