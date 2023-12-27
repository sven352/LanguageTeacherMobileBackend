from fastapi import FastAPI
from fastapi_socketio import SocketManager


class ChatSocketManager:
    def __init__(self, app: FastAPI):
        self.socket_manager = SocketManager(app=app)

    async def send_message(self, sid, message):
        await self.socket_manager.emit("chat_message", {"message": message}, to=sid)

    async def chatbot_response(self, message):
        # Simple echo chatbot logic - replace with more complex logic as needed
        return f"Bot: {message}"

    async def on_connect(self, sid, environ):
        print("User connected", sid)
        await self.send_message(
            sid, "Welcome to the chatbot! Type a message to start chatting."
        )

    async def on_disconnect(self, sid):
        print("User disconnected", sid)

    async def on_user_message(self, sid, data):
        user_message = data["message"]
        print(f"Message from {sid}: {user_message}")
        bot_response = await self.chatbot_response(user_message)
        await self.send_message(sid, bot_response)

    def register_events(self):
        self.socket_manager.on("connect", handler=self.on_connect)
        self.socket_manager.on("disconnect", handler=self.on_disconnect)
        self.socket_manager.on("user_message", handler=self.on_user_message)
