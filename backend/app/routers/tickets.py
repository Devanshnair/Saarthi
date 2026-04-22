from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from .. import database, models, schemas

router = APIRouter(prefix="/api/tickets", tags=["Tickets"])

@router.get("/", response_model=List[schemas.TicketSchema])
def get_all_tickets(user_id: int, db: Session = Depends(database.get_db)):
    """
    Fetch all tickets for a specific company (user_id).
    In a real app, you'd get user_id from a JWT token.
    """
    tickets = db.query(models.Ticket).filter(models.Ticket.user_id == user_id).order_by(models.Ticket.created_at.desc()).all()
    return tickets