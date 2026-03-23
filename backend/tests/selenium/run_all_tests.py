#!/usr/bin/env python3
"""
Comprehensive Selenium Test Runner for All Modules
This script runs all Selenium tests for the application modules
"""

import subprocess
import sys
import time
import os
from pathlib import Path


def run_test_file(test_file_path):
    """Run a single test file and return results"""
    print(f"\n{'='*60}")
    print(f"Running: {test_file_path}")
    print(f"{'='*60}")
    
    try:
        # Run the test file
        result = subprocess.run(
            [sys.executable, "-m", "pytest", test_file_path, "-v", "-s"],
            capture_output=True,
            text=True,
            cwd=Path(__file__).parent.parent.parent
        )
        
        print(f"Exit Code: {result.returncode}")
        if result.stdout:
            print("STDOUT:")
            print(result.stdout)
        if result.stderr:
            print("STDERR:")
            print(result.stderr)
            
        return result.returncode == 0
        
    except Exception as e:
        print(f"Error running {test_file_path}: {e}")
        return False


def main():
    """Run all Selenium tests"""
    print("🚀 Starting Comprehensive Selenium Test Suite")
    print("Testing all application modules and functionalities")
    
    # Get the directory containing test files
    test_dir = Path(__file__).parent
    test_files = [
        "test_login_ui.py",
        "test_all_modules.py", 
        "test_user_modules.py"
    ]
    
    results = {}
    total_tests = len(test_files)
    passed_tests = 0
    
    start_time = time.time()
    
    for test_file in test_files:
        test_path = test_dir / test_file
        if test_path.exists():
            success = run_test_file(str(test_path))
            results[test_file] = "PASSED" if success else "FAILED"
            if success:
                passed_tests += 1
        else:
            print(f"⚠ Test file not found: {test_path}")
            results[test_file] = "NOT FOUND"
    
    end_time = time.time()
    duration = end_time - start_time
    
    # Print summary
    print(f"\n{'='*60}")
    print("🏁 TEST SUITE SUMMARY")
    print(f"{'='*60}")
    print(f"Total Tests: {total_tests}")
    print(f"Passed: {passed_tests}")
    print(f"Failed: {total_tests - passed_tests}")
    print(f"Duration: {duration:.2f} seconds")
    print(f"\nResults:")
    
    for test_file, result in results.items():
        status_emoji = "✅" if result == "PASSED" else "❌" if result == "FAILED" else "⚠️"
        print(f"  {status_emoji} {test_file}: {result}")
    
    # Overall result
    overall_success = passed_tests == total_tests
    print(f"\n{'='*60}")
    if overall_success:
        print("🎉 ALL TESTS PASSED! All modules are working correctly.")
    else:
        print(f"⚠️  {total_tests - passed_tests} test(s) failed. Check the logs above.")
    print(f"{'='*60}")
    
    return overall_success


if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
