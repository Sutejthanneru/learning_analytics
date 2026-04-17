from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient
from typing import List, Optional
import datetime
import jwt
import bcrypt
from bson import ObjectId

app = FastAPI(title="Learning Analytics API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = AsyncIOMotorClient("mongodb://localhost:27017", serverSelectionTimeoutMS=2000)
db = client.learning_analytics

SECRET_KEY = "supersecretkey"
ALGORITHM = "HS256"

# Memory fallback dictionaries
memory_db = []
memory_users = []

class UserCreate(BaseModel):
    username: str
    password: str
    role: str # 'student', 'teacher', 'admin'

class UserLogin(BaseModel):
    username: str
    password: str

class StudentActivity(BaseModel):
    student_id: str
    course_id: str
    activity_type: str
    score: Optional[float] = None
    time_spent_minutes: Optional[int] = None
    timestamp: datetime.datetime = None

class ActivityUpdate(BaseModel):
    course_id: Optional[str] = None
    activity_type: Optional[str] = None
    score: Optional[float] = None
    time_spent_minutes: Optional[int] = None

# Custom ID helper
def fix_id(doc):
    if doc and "_id" in doc:
        doc["_id"] = str(doc["_id"])
    return doc

# Auth Dependency
async def get_current_user(authorization: str = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid token")
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

@app.post("/api/auth/register")
async def register(user: UserCreate):
    hashed_pass = bcrypt.hashpw(user.password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    user_dict = {"username": user.username, "password": hashed_pass, "role": user.role}
    
    try:
        await client.server_info()
        existing = await db.users.find_one({"username": user.username})
        if existing:
            raise HTTPException(status_code=400, detail="Username already exists")
        await db.users.insert_one(user_dict)
    except Exception as e:
        if isinstance(e, HTTPException): raise e
        if any(u["username"] == user.username for u in memory_users):
            raise HTTPException(status_code=400, detail="Username already exists")
        memory_users.append(user_dict)
        
    return {"message": "User created successfully"}

@app.post("/api/auth/login")
async def login(user: UserLogin):
    db_user = None
    try:
        await client.server_info()
        db_user = await db.users.find_one({"username": user.username})
    except Exception as e:
        db_user = next((u for u in memory_users if u["username"] == user.username), None)
        
    if not db_user or not bcrypt.checkpw(user.password.encode('utf-8'), db_user["password"].encode('utf-8')):
        raise HTTPException(status_code=401, detail="Invalid credentials")
        
    token_data = {"username": db_user["username"], "role": db_user["role"]}
    token = jwt.encode(token_data, SECRET_KEY, algorithm=ALGORITHM)
    return {"token": token, "role": db_user["role"], "username": db_user["username"]}

@app.get("/api/users")
async def get_users(current_user: dict = Depends(get_current_user)):
    try:
        await client.server_info()
        users = await db.users.find({}, {"password": 0}).to_list(length=100)
    except Exception as e:
        users = [{"username": u["username"], "role": u["role"]} for u in memory_users]
    return {"users": [fix_id(u) for u in users]}

@app.post("/api/activities/")
async def record_activity(activity: StudentActivity, current_user: dict = Depends(get_current_user)):
    # Standard recording
    if activity.timestamp is None:
        activity.timestamp = datetime.datetime.utcnow()
    activity_dict = activity.dict()
    
    try:
        await client.server_info()
        await db.activities.insert_one(activity_dict)
    except Exception as e:
        activity_dict["_id"] = str(len(memory_db) + 1)
        memory_db.append(activity_dict)
        
    return {"status": "success", "message": "Activity recorded successfully"}

@app.put("/api/activities/{activity_id}")
async def edit_activity(activity_id: str, updates: ActivityUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can edit.")
    
    update_data = {k: v for k, v in updates.dict().items() if v is not None}
    if not update_data:
        return {"message": "No fields to update"}
        
    try:
        await client.server_info()
        await db.activities.update_one({"_id": ObjectId(activity_id)}, {"$set": update_data})
    except Exception as e:
        # Update in memory
        for a in memory_db:
            if str(a.get("_id")) == activity_id:
                a.update(update_data)
                break
    return {"status": "success"}

@app.get("/api/activities/raw")
async def get_raw_activities(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Only admins can view raw activity logs.")
    try:
        await client.server_info()
        acts = await db.activities.find({}).to_list(length=200)
        return [fix_id(a) for a in acts]
    except Exception as e:
        return memory_db

@app.get("/api/analytics/{student_id}")
async def get_student_analytics(student_id: str, current_user: dict = Depends(get_current_user)):
    # Admin, teacher, and student can ALL view this. 
    # The requirement: "students can view about their info and if they want they search their friend id and then they can view it"
    # Meaning any student can basically search any student_id.
    
    try:
        await client.server_info()
        cursor = db.activities.find({"student_id": student_id})
        activities = await cursor.to_list(length=100)
    except Exception as e:
        activities = [a for a in memory_db if a["student_id"] == student_id]
        
    if not activities:
        return {"status": "no data", "student_id": student_id, "recommendations": ["No data available."]}
    
    total_time = sum([a.get("time_spent_minutes", 0) for a in activities if a.get("time_spent_minutes")])
    scores = [a.get("score") for a in activities if a.get("score") is not None]
    avg_score = sum(scores) / len(scores) if scores else None
    
    recommendations = []
    if avg_score is not None:
        if avg_score < 70:
            recommendations.append("Average score is below 70. Recommending foundation review.")
        elif avg_score > 90:
            recommendations.append("Excellent work! Advancing track recommended.")
            
    if total_time < 30:
        recommendations.append("Try to spend more time engaging with the course materials.")
    else:
        recommendations.append("Great engagement! Keep up the consistent study habits.")
        
    if not recommendations:
        recommendations.append("On track.")
        
    act_cleaned = []
    for a in reversed(activities[-10:]):
        val = {
            "id": str(a.get("_id", "")),
            "course_id": a.get("course_id"),
            "type": a.get("activity_type"), 
            "score": a.get("score"),
            "time_spent": a.get("time_spent_minutes"),
            "date": a.get("timestamp").isoformat() if a.get("timestamp") else None
        }
        act_cleaned.append(val)
        
    return {
        "student_id": student_id,
        "total_activities": len(activities),
        "total_time_spent_minutes": total_time,
        "average_score": round(avg_score, 2) if avg_score is not None else "N/A",
        "recommendations": recommendations,
        "recent_activities": act_cleaned
    }

@app.get("/api/dashboard/summary")
async def get_dashboard_summary(current_user: dict = Depends(get_current_user)):
    try:
        await client.server_info()
        total_records = await db.activities.count_documents({})
        pipeline = [{"$group": {"_id": "$student_id", "total_score": {"$avg": "$score"}}}]
        cursor = db.activities.aggregate(pipeline)
        students_stats = await cursor.to_list(length=100)
    except Exception as e:
        total_records = len(memory_db)
        if total_records == 0:
            students_stats = []
        else:
            student_ids = set([a["student_id"] for a in memory_db])
            students_stats = []
            for sid in student_ids:
                s_scores = [a["score"] for a in memory_db if a["student_id"] == sid and a["score"] is not None]
                if s_scores:
                    students_stats.append({"_id": sid, "total_score": sum(s_scores)/len(s_scores)})
                else:
                    students_stats.append({"_id": sid, "total_score": None})
    
    active_students_count = len(students_stats)
    overall_avg_scores = [s["total_score"] for s in students_stats if s.get("total_score") is not None]
    overall_avg = sum(overall_avg_scores) / len(overall_avg_scores) if overall_avg_scores else 0

    return {
        "total_records": total_records,
        "active_students": active_students_count,
        "overall_average_score": round(overall_avg, 2),
        "status": "Healthy"
    }

