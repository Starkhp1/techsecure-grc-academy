CREATE TABLE grc_catalog (
  owner_id TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data) AND json_extract(data, '$.id') IS id),
  risk_id TEXT CHECK (risk_id IS NULL OR (type = 'risk' AND risk_id = id)),
  PRIMARY KEY (owner_id, type, id),
  FOREIGN KEY (owner_id, risk_id) REFERENCES risks(owner_id, id)
);

CREATE TABLE grc_links (
  owner_id TEXT NOT NULL,
  from_type TEXT NOT NULL,
  from_id TEXT NOT NULL,
  to_type TEXT NOT NULL,
  to_id TEXT NOT NULL,
  relation TEXT NOT NULL,
  PRIMARY KEY (owner_id, from_type, from_id, to_type, to_id, relation),
  FOREIGN KEY (owner_id, from_type, from_id) REFERENCES grc_catalog(owner_id, type, id),
  FOREIGN KEY (owner_id, to_type, to_id) REFERENCES grc_catalog(owner_id, type, id)
);

CREATE INDEX grc_links_target ON grc_links(owner_id, to_type, to_id);
