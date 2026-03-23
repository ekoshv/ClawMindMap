from __future__ import annotations

from sqlalchemy import Column, String, Text

from .db import Base


class MapStore(Base):
    __tablename__ = "maps"

    id = Column(String, primary_key=True)
    payload = Column(Text, nullable=False)


class NoteStore(Base):
    __tablename__ = "notes"

    key = Column(String, primary_key=True)
    map_id = Column(String, nullable=False, index=True)
    node_id = Column(String, nullable=False, index=True)
    content = Column(Text, nullable=False, default="")
