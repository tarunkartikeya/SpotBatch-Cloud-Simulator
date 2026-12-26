import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient
from app.database.base import Base
from app.database.session import get_db
import app.database.session as session_module
import app.simulator.manager as manager_module
from app.main import app

# In-memory SQLite with StaticPool so all connections share the same memory DB
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

@pytest.fixture(scope="function")
def db_session():
    engine = create_engine(
        SQLALCHEMY_DATABASE_URL,
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()

    # Monkey patch SessionLocal in session and manager module during tests
    orig_session_local = session_module.SessionLocal
    orig_mgr_session_local = manager_module.SessionLocal
    session_module.SessionLocal = TestingSessionLocal
    manager_module.SessionLocal = TestingSessionLocal

    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        session_module.SessionLocal = orig_session_local
        manager_module.SessionLocal = orig_mgr_session_local

@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
