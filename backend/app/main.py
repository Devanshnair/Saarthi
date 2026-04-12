from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
import models, auth, database, schemas
from routers import faq_generator

app = FastAPI()

app.add_middleware(
    CORSMiddleware, 
    allow_origins=["*"],
    allow_credentials=True, 
    allow_methods=["*"],
    allow_headers=["*"],
)

models.Base.metadata.create_all(bind=database.engine)

# Include Routers
app.include_router(faq_generator.router)

@app.post("/register", response_model=schemas.UserOut)
def register(user_in: schemas.UserCreate, db: Session = Depends(database.get_db)):
    existing_user = db.query(models.User).filter(
        (models.User.username == user_in.username) | 
        (models.User.company_name == user_in.company_name)
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Username or Company name already registered"
        )
    
    new_user = models.User(
        username=user_in.username,
        hashed_password=auth.hash_password(user_in.password),
        company_name=user_in.company_name,
        domain=user_in.domain,
        website_url=str(user_in.website_url) # Ensure it's stored as a string
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    return new_user

@app.post("/login", response_model=schemas.Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(database.get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = auth.create_access_token(data={"sub": str(user.id)})
    return {
        "access_token": token, 
        "token_type": "bearer", 
    }