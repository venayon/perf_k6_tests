from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel, Field, field_validator
from typing import List, Optional
from datetime import date
import re
import uvicorn
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError
import os
import uuid


app = FastAPI(title="Person Address API", version="1.0.0")

# MongoDB connection
MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DATABASE_NAME = "persons_db"
COLLECTION_NAME = "persons"

# MongoDB client
client = None
db = None
collection = None


@app.on_event("startup")
async def startup_db_client():
    global client, db, collection
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DATABASE_NAME]
    collection = db[COLLECTION_NAME]
    # Create index on person_id for faster lookups
    await collection.create_index("person_id", unique=True)
    print(f"Connected to MongoDB at {MONGODB_URL}")


@app.on_event("shutdown")
async def shutdown_db_client():
    if client:
        client.close()
        print("Closed MongoDB connection")


class Subdivision(BaseModel):
    code: str = Field(..., min_length=2, max_length=6)
    name: str = Field(..., min_length=1, max_length=35)


class Country(BaseModel):
    code: str = Field(..., min_length=2, max_length=2)
    name: str = Field(..., min_length=1, max_length=35)


class Address(BaseModel):
    lines: List[str] = Field(..., min_length=1, max_length=3)
    town: str = Field(..., min_length=1, max_length=35)
    county: Optional[str] = Field(None, min_length=1, max_length=35)
    postcode: str
    subdivision: Optional[Subdivision] = None
    country: Country

    @field_validator('lines')
    @classmethod
    def validate_lines(cls, v):
        for line in v:
            if not (1 <= len(line) <= 35):
                raise ValueError('Each address line must be 1-35 characters')
        return v

    @field_validator('postcode')
    @classmethod
    def validate_postcode(cls, v):
        pattern = r'^[A-Z]{1,2}[0-9][0-9A-Z]? [0-9][A-Z]{2}$'
        if not re.match(pattern, v):
            raise ValueError('Invalid UK postcode format')
        return v


class LocalCustodian(BaseModel):
    code: int = Field(..., ge=0)
    name: str = Field(..., min_length=1)


class AddressData(BaseModel):
    id: str = Field(..., min_length=1, max_length=40)
    uprn: int = Field(..., ge=0)
    address: Address
    localCustodian: Optional[LocalCustodian] = None
    location: Optional[List[float]] = Field(None, min_length=2, max_length=2)
    language: str = Field(..., min_length=2, max_length=2)

    @field_validator('location')
    @classmethod
    def validate_location(cls, v):
        if v is not None:
            for coord in v:
                if not (-180 <= coord <= 180):
                    raise ValueError('Location coordinates must be between -180 and 180')
        return v


class PersonCreate(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    dob: date
    address: AddressData


class PersonResponse(BaseModel):
    person_id: str
    first_name: str
    last_name: str
    dob: date
    address: AddressData


def person_helper(person) -> dict:
    """Convert MongoDB document to dictionary"""
    return {
        "person_id": person["person_id"],
        "first_name": person["first_name"],
        "last_name": person["last_name"],
        "dob": person["dob"],
        "address": person["address"]
    }


@app.get("/")
def read_root():
    return {"message": "Person Address API", "version": "1.0.0"}


@app.post("/persons", response_model=PersonResponse, status_code=status.HTTP_201_CREATED)
async def create_person(person: PersonCreate):
    """Create a new person with address"""
    # Get the count of existing persons to generate ID
    #count = await collection.count_documents({})
    person_id = str(uuid.uuid4())
    print(f"person id created : {person_id}")
    person_data = {
        "person_id": person_id,
        "first_name": person.first_name,
        "last_name": person.last_name,
        "dob": person.dob.isoformat(),
        "address": person.address.model_dump()
    }

    try:
        await collection.insert_one(person_data)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Person with id {person_id} already exists"
        )

    # Convert date back to date object for response
    person_data["dob"] = person.dob
    return PersonResponse(**person_data)


@app.get("/persons", response_model=List[PersonResponse])
async def get_all_persons():
    """Get all persons"""
    persons = []
    async for person in collection.find():
        # Convert ISO date string back to date object
        person["dob"] = date.fromisoformat(person["dob"])
        persons.append(PersonResponse(**person_helper(person)))
    return persons


@app.get("/persons/{person_id}", response_model=PersonResponse)
async def get_person(person_id: str):
    """Get a specific person by ID"""
    person = await collection.find_one({"person_id": person_id})

    if person is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Person with id {person_id} not found"
        )

    # Convert ISO date string back to date object
    person["dob"] = date.fromisoformat(person["dob"])
    return PersonResponse(**person_helper(person))


@app.delete("/persons/{person_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_person(person_id: str):
    """Delete a person"""
    result = await collection.delete_one({"person_id": person_id})

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Person with id {person_id} not found"
        )

    return None


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)