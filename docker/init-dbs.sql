-- ============================================================================
-- VoyageCraft Multi-Database Initialization Script
-- Executed on initial PostgreSQL container startup (/docker-entrypoint-initdb.d)
-- Ensures separate microservice schemas exist for clean service boundary isolation
-- ============================================================================

SELECT 'CREATE DATABASE voyagecraft_auth'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'voyagecraft_auth')\gexec

SELECT 'CREATE DATABASE voyagecraft_inventory'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'voyagecraft_inventory')\gexec

SELECT 'CREATE DATABASE voyagecraft_booking'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'voyagecraft_booking')\gexec

SELECT 'CREATE DATABASE voyagecraft_payment'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'voyagecraft_payment')\gexec

SELECT 'CREATE DATABASE voyagecraft_package'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'voyagecraft_package')\gexec
