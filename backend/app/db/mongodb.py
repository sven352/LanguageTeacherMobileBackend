from motor.motor_asyncio import AsyncIOMotorClient
from bson.objectid import ObjectId
import os
from dotenv import load_dotenv
from config import config

load_dotenv()


class MongoDB:
    client: AsyncIOMotorClient = None
    db = None

    def __init__(self, uri, db_name):
        self.client = AsyncIOMotorClient(uri)
        self.db = self.client[db_name]

    async def save_message(self, message_data):
        await self.db.messages.insert_one(message_data)

    async def get_messages(self):
        cursor = self.db.messages.find()
        return await cursor.to_list(length=100)  # Adjust the length as needed


# Initialize MongoDB connection
mongodb_password = os.getenv("MONGODB_PASSWORD")
mongodb_username = os.getenv("MONGODB_USERNAME")
uri = f"mongodb+srv://{mongodb_username}:{mongodb_password}@cluster0.dt0wygt.mongodb.net/?retryWrites=true&w=majority"
mongo_db = MongoDB(uri, config.MONGODB_DB_NAME)
