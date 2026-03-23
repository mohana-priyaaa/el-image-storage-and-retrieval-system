from app.db.session import SessionLocal
from app.models.user import User
from app.core.security import get_password_hash

def update_all_passwords():
    db = SessionLocal()
    try:
        users = db.query(User).all()
        for user in users:
            if user.username == 'superadmin':
                new_hash = get_password_hash('superadmin')
            else:
                new_hash = get_password_hash(user.username)
            
            user.password = new_hash
            print(f'Updated password for {user.username}')
        
        db.commit()
        print('All user passwords updated successfully')
    finally:
        db.close()

if __name__ == "__main__":
    update_all_passwords()
