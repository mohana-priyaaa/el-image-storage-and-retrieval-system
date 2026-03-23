from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time


def test_comprehensive_modules():
    """Comprehensive test of all modules with working login"""
    driver = webdriver.Chrome()
    driver.maximize_window()
    
    try:
        print("=== COMPREHENSIVE MODULE TESTING ===")
        
        # Step 1: Login
        print("Step 1: Testing login...")
        driver.get("http://172.18.7.24:3001")
        time.sleep(3)
        
        username = driver.find_element(By.CSS_SELECTOR, 'input[placeholder*="username" i]')
        password = driver.find_element(By.CSS_SELECTOR, 'input[type="password"]')
        submit_button = driver.find_element(By.XPATH, "//button[@type='submit']")
        
        username.send_keys("systemadmin")
        password.send_keys("TataPowerQRDSAdmin#@2025")
        submit_button.click()
        
        time.sleep(5)
        
        if "login" in driver.current_url.lower():
            print("❌ Login failed - still on login page")
            driver.save_screenshot("comprehensive_login_failed.png")
            return False
        else:
            print("✅ Login successful")
        
        # Step 2: Test main admin modules
        admin_modules = [
            ("/admin-dashboard", "Admin Dashboard"),
            ("/user-management", "User Management"),
            ("/machine-management", "Machine Management"),
            ("/search-files", "Search Files"),
            ("/mbd-data-management", "MDB Data Management"),
            ("/reports-admin", "Reports Admin"),
            ("/storage-monitor", "Storage Monitor"),
            ("/machine-status", "Machine Status")
        ]
        
        print("\nStep 2: Testing admin modules accessibility...")
        for url_path, module_name in admin_modules:
            try:
                print(f"  Testing {module_name}...")
                driver.get(f"http://172.18.7.24:3001{url_path}")
                time.sleep(3)
                
                if url_path in driver.current_url:
                    print(f"  ✅ {module_name} - Accessible")
                    
                    # Test for interactive elements
                    buttons = driver.find_elements(By.TAG_NAME, "button")
                    forms = driver.find_elements(By.TAG_NAME, "form")
                    inputs = driver.find_elements(By.TAG_NAME, "input")
                    tables = driver.find_elements(By.CSS_SELECTOR, ".ant-table")
                    
                    print(f"    Found {len(buttons)} buttons, {len(forms)} forms, {len(inputs)} inputs, {len(tables)} tables")
                    
                    # Test clicking a button if available
                    if buttons:
                        try:
                            buttons[0].click()
                            time.sleep(2)
                            print(f"    ✅ Button interaction tested")
                        except:
                            pass
                else:
                    print(f"  ⚠️ {module_name} - Redirected or inaccessible")
                    
            except Exception as e:
                print(f"  ❌ {module_name} - Error: {e}")
        
        # Step 3: Test user modules
        user_modules = [
            ("/user-dashboard", "User Dashboard"),
            ("/mdb-data-download", "MDB Data Download"),
            ("/user-reports", "User Reports")
        ]
        
        print("\nStep 3: Testing user modules...")
        for url_path, module_name in user_modules:
            try:
                print(f"  Testing {module_name}...")
                driver.get(f"http://172.18.7.24:3001{url_path}")
                time.sleep(3)
                
                if url_path in driver.current_url:
                    print(f"  ✅ {module_name} - Accessible")
                    
                    # Test for interactive elements
                    buttons = driver.find_elements(By.TAG_NAME, "button")
                    forms = driver.find_elements(By.TAG_NAME, "form")
                    inputs = driver.find_elements(By.TAG_NAME, "input")
                    
                    print(f"    Found {len(buttons)} buttons, {len(forms)} forms, {len(inputs)} inputs")
                else:
                    print(f"  ⚠️ {module_name} - Redirected (expected for admin user)")
                    
            except Exception as e:
                print(f"  ❌ {module_name} - Error: {e}")
        
        # Step 4: Test navigation
        print("\nStep 4: Testing navigation menu...")
        driver.get("http://172.18.7.24:3001/admin-dashboard")
        time.sleep(2)
        
        try:
            menu_items = driver.find_elements(By.CSS_SELECTOR, ".ant-menu-item")
            print(f"  Found {len(menu_items)} menu items")
            
            # Test clicking a few menu items
            for i, menu_item in enumerate(menu_items[:5]):
                try:
                    menu_text = menu_item.text.strip()
                    print(f"  Testing menu item: '{menu_text}'")
                    menu_item.click()
                    time.sleep(3)
                    
                    # Go back to dashboard
                    driver.get("http://172.18.7.24:3001/admin-dashboard")
                    time.sleep(2)
                    print(f"    ✅ Menu navigation {i+1} tested")
                except Exception as e:
                    print(f"    ❌ Menu navigation {i+1} failed: {e}")
                    
        except Exception as e:
            print(f"  ❌ Navigation test error: {e}")
        
        print("\n=== COMPREHENSIVE TESTING COMPLETED ===")
        driver.save_screenshot("comprehensive_test_complete.png")
        return True
        
    except Exception as e:
        print(f"❌ Comprehensive test failed: {e}")
        driver.save_screenshot("comprehensive_test_error.png")
        return False
    
    finally:
        time.sleep(2)
        driver.quit()


if __name__ == "__main__":
    test_comprehensive_modules()
