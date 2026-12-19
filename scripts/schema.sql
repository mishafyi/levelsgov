-- scripts/schema.sql

DROP TABLE IF EXISTS employment CASCADE;
DROP TABLE IF EXISTS accessions CASCADE;
DROP TABLE IF EXISTS separations CASCADE;
DROP TABLE IF EXISTS data_imports CASCADE;

CREATE TABLE data_imports (
    id SERIAL PRIMARY KEY,
    dataset_type VARCHAR(20) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    file_hash VARCHAR(64),
    imported_at TIMESTAMP DEFAULT NOW(),
    row_count INTEGER,
    snapshot_month VARCHAR(6),
    status VARCHAR(20) DEFAULT 'pending'
);

CREATE TABLE employment (
    id SERIAL PRIMARY KEY,
    import_id INTEGER,
    age_bracket TEXT,
    agency TEXT,
    agency_code TEXT,
    agency_subelement TEXT,
    agency_subelement_code TEXT,
    annualized_adjusted_basic_pay NUMERIC(10,0),
    appointment_type TEXT,
    appointment_type_code TEXT,
    employee_count INTEGER,
    duty_station_country TEXT,
    duty_station_country_code TEXT,
    duty_station_state TEXT,
    duty_station_state_abbreviation TEXT,
    duty_station_state_code TEXT,
    education_level TEXT,
    education_level_code TEXT,
    grade TEXT,
    length_of_service_years NUMERIC(5,1),
    occupational_group TEXT,
    occupational_group_code TEXT,
    occupational_series TEXT,
    occupational_series_code TEXT,
    pay_plan TEXT,
    pay_plan_code TEXT,
    snapshot_yyyymm TEXT CHECK (snapshot_yyyymm ~ '^\d{6}$'),
    stem_occupation TEXT,
    stem_occupation_type TEXT,
    supervisory_status TEXT,
    supervisory_status_code TEXT,
    work_schedule TEXT,
    work_schedule_code TEXT
);

CREATE TABLE accessions (
    id SERIAL PRIMARY KEY,
    import_id INTEGER,
    accession_category TEXT,
    accession_category_code TEXT,
    age_bracket TEXT,
    agency TEXT,
    agency_code TEXT,
    agency_subelement TEXT,
    agency_subelement_code TEXT,
    annualized_adjusted_basic_pay NUMERIC(10,0),
    appointment_type TEXT,
    appointment_type_code TEXT,
    employee_count INTEGER,
    duty_station_country TEXT,
    duty_station_country_code TEXT,
    duty_station_state TEXT,
    duty_station_state_abbreviation TEXT,
    duty_station_state_code TEXT,
    education_level TEXT,
    education_level_code TEXT,
    grade TEXT,
    length_of_service_years NUMERIC(5,1),
    occupational_group TEXT,
    occupational_group_code TEXT,
    occupational_series TEXT,
    occupational_series_code TEXT,
    pay_plan TEXT,
    pay_plan_code TEXT,
    personnel_action_effective_date_yyyymm TEXT,
    stem_occupation TEXT,
    stem_occupation_type TEXT,
    supervisory_status TEXT,
    supervisory_status_code TEXT,
    work_schedule TEXT,
    work_schedule_code TEXT
);

CREATE TABLE separations (
    id SERIAL PRIMARY KEY,
    import_id INTEGER,
    age_bracket TEXT,
    agency TEXT,
    agency_code TEXT,
    agency_subelement TEXT,
    agency_subelement_code TEXT,
    annualized_adjusted_basic_pay NUMERIC(10,0),
    appointment_type TEXT,
    appointment_type_code TEXT,
    employee_count INTEGER,
    duty_station_country TEXT,
    duty_station_country_code TEXT,
    duty_station_state TEXT,
    duty_station_state_abbreviation TEXT,
    duty_station_state_code TEXT,
    education_level TEXT,
    education_level_code TEXT,
    grade TEXT,
    length_of_service_years NUMERIC(5,1),
    occupational_group TEXT,
    occupational_group_code TEXT,
    occupational_series TEXT,
    occupational_series_code TEXT,
    pay_plan TEXT,
    pay_plan_code TEXT,
    personnel_action_effective_date_yyyymm TEXT,
    separation_category TEXT,
    separation_category_code TEXT,
    stem_occupation TEXT,
    stem_occupation_type TEXT,
    supervisory_status TEXT,
    supervisory_status_code TEXT,
    work_schedule TEXT,
    work_schedule_code TEXT
);

-- Employment: single-column indexes
CREATE INDEX idx_emp_agency ON employment(agency_code);
CREATE INDEX idx_emp_state ON employment(duty_station_state_abbreviation);
CREATE INDEX idx_emp_occ ON employment(occupational_series_code);
CREATE INDEX idx_emp_occ_group ON employment(occupational_group_code);
CREATE INDEX idx_emp_grade ON employment(grade);
CREATE INDEX idx_emp_pay_plan ON employment(pay_plan_code);
CREATE INDEX idx_emp_education ON employment(education_level_code);
CREATE INDEX idx_emp_age ON employment(age_bracket);
CREATE INDEX idx_emp_snapshot ON employment(snapshot_yyyymm);
CREATE INDEX idx_emp_pay ON employment(annualized_adjusted_basic_pay);

-- Employment: composite indexes for common multi-filter patterns
CREATE INDEX idx_emp_agency_state ON employment(agency_code, duty_station_state_abbreviation);
CREATE INDEX idx_emp_agency_occ ON employment(agency_code, occupational_series_code);
CREATE INDEX idx_emp_snapshot_agency ON employment(snapshot_yyyymm, agency_code);

-- Accessions indexes
CREATE INDEX idx_acc_agency ON accessions(agency_code);
CREATE INDEX idx_acc_state ON accessions(duty_station_state_abbreviation);
CREATE INDEX idx_acc_occ ON accessions(occupational_series_code);
CREATE INDEX idx_acc_date ON accessions(personnel_action_effective_date_yyyymm);
CREATE INDEX idx_acc_date_agency ON accessions(personnel_action_effective_date_yyyymm, agency_code);

-- Separations indexes
CREATE INDEX idx_sep_agency ON separations(agency_code);
CREATE INDEX idx_sep_state ON separations(duty_station_state_abbreviation);
CREATE INDEX idx_sep_occ ON separations(occupational_series_code);
CREATE INDEX idx_sep_date ON separations(personnel_action_effective_date_yyyymm);
CREATE INDEX idx_sep_date_agency ON separations(personnel_action_effective_date_yyyymm, agency_code);
CREATE INDEX idx_sep_category ON separations(separation_category_code);

-- Import tracking (enables month-level idempotent re-imports)
CREATE INDEX idx_emp_import ON employment(import_id);
CREATE INDEX idx_acc_import ON accessions(import_id);
CREATE INDEX idx_sep_import ON separations(import_id);
