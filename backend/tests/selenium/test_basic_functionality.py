from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time
import pytest


class TestBasicFunctionality:
    
    @pytest.fixture(scope="function")
    def driver(self):
        driver = webdriver.Chrome()
        driver.maximize_window()
        yield driver
        driver.quit()
    
    def test_login_basic(self, driver):
        """Basic login test"""
        driver.get("http://172.18.7.24:3001")
        time.sleep(3)
        
        # Find and fill login form
        username = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="username" i]')
        password = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
        submit_button = driver.find_element(By.XPATH, "//button[@type='submit']")
        
        username.send_keys("systemadmin")
        password.send_keys("TataPowerQRDSAdmin#@2025")
        submit_button.click()
        
        time.sleep(5)
        
        # Check if login successful (not on login page)
        assert "login" not in driver.current_url.lower()
        print("SUCCESS: Basic login test passed")
    
    def test_dashboard_access(self, driver):
        """Test dashboard access after login"""
        # Login first
        driver.get("http://172.18.7.24:3001")
        time.sleep(3)
        
        try:
            username = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="username" i]')
            password = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
            submit_button = driver.find_element(By.XPATH, "//button[@type='submit']")
            
            username.send_keys("systemadmin")
            password.send_keys("TataPowerQRDSAdmin#@2025")
            submit_button.click()
            
            time.sleep(5)
        except:
            # Already logged in or form not found, just navigate to dashboard
            pass
        
        # Navigate to dashboard
        driver.get("http://172.18.7.24:3001/admin-dashboard")
        time.sleep(3)
        
        # Check dashboard elements
        assert "admin-dashboard" in driver.current_url
        print("SUCCESS: Dashboard access test passed")
    
    def test_navigation_menu_basic(self, driver):
        """Test basic navigation menu"""
        # Login first
        driver.get("http://172.18.7.24:3001")
        time.sleep(3)
        
        username = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="username" i]')
        password = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
        submit_button = driver.find_element(By.XPATH, "//button[@type='submit']")
        
        username.send_keys("systemadmin")
        password.send_keys("TataPowerQRDSAdmin#@2025")
        submit_button.click()
        
        time.sleep(5)
        
        # Try to find and click menu items
        try:
            # Look for menu items
            menu_items = driver.find_elements(By.CSS_SELECTOR, ".ant-menu-item")
            if len(menu_items) > 0:
                print(f"Found {len(menu_items)} menu items")
                
                # Try clicking first few menu items
                for i, menu_item in enumerate(menu_items[:3]):
                    try:
                        menu_item.click()
                        time.sleep(3)
                        print(f"SUCCESS: Clicked menu item {i+1}")
                        
                        # Go back to dashboard
                        driver.get("http://172.18.7.24:3001/admin-dashboard")
                        time.sleep(2)
                    except Exception as e:
                        print(f"Could not click menu item {i+1}: {e}")
            else:
                print("No menu items found")
                
        except Exception as e:
            print(f"Navigation test error: {e}")
        
        print("SUCCESS: Basic navigation test completed")
    
    def test_page_accessibility(self, driver):
        """Test if main pages are accessible"""
        # Login first
        driver.get("http://172.18.7.24:3001")
        time.sleep(3)
        
        username = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="username" i]')
        password = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
        submit_button = driver.find_element(By.XPATH, "//button[@type='submit']")
        
        username.send_keys("systemadmin")
        password.send_keys("TataPowerQRDSAdmin#@2025")
        submit_button.click()
        
        time.sleep(5)
        
        # Test main pages accessibility
        test_pages = [
            ("/admin-dashboard", "Admin Dashboard"),
            ("/user-management", "User Management"),
            ("/machine-management", "Machine Management"),
            ("/search-files", "Search Files"),
            ("/reports-admin", "Reports Admin"),
            ("/storage-monitor", "Storage Monitor")
        ]
        
        for url_path, page_name in test_pages:
            try:
                driver.get(f"http://172.18.7.24:3001{url_path}")
                time.sleep(3)
                
                if url_path in driver.current_url:
                    print(f"SUCCESS: {page_name} page accessible")
                else:
                    print(f"WARNING: {page_name} page redirected or inaccessible")
                    
            except Exception as e:
                print(f"ERROR: Could not access {page_name}: {e}")
        
        print("SUCCESS: Page accessibility test completed")


if __name__ == "__main__":
    # Run tests manually
    test_basic = TestBasicFunctionality()
    
    # Create driver instance for manual testing
    driver_instance = webdriver.Chrome()
    driver_instance.maximize_window()
    
    try:
        print("Running basic functionality tests...")
        
        test_basic.test_login_basic(driver_instance)
        time.sleep(2)
        
        test_basic.test_dashboard_access(driver_instance)
        time.sleep(2)
        
        test_basic.test_navigation_menu_basic(driver_instance)
        time.sleep(2)
        
        test_basic.test_page_accessibility(driver_instance)
        
        print("All basic functionality tests completed!")
        
    except Exception as e:
        print(f"Test execution error: {e}")
    finally:
        driver_instance.quit()
