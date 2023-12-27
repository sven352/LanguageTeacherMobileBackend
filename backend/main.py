# main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.websockets.socket import ChatSocketManager

app = FastAPI()


# CORS - Origins
origins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:4173",
    "http://localhost:3000",
]

# CORS - Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# connect to database


chat_socket_manager = ChatSocketManager(app)
chat_socket_manager.register_events()

# Mount routes
# app.include_router(route1_router, prefix="/api")

# Attach Socket.IO
# socket_manager.attach(app)


@app.get("/")
async def read_root():
    return {"message": "Welcome to the FastAPI application!"}
