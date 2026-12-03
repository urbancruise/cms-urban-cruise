CREATE TABLE IF NOT EXISTS website_contact_inquiries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  city_id INT NOT NULL,
  name VARCHAR(120) NOT NULL,
  phone_number VARCHAR(20) NOT NULL,
  email VARCHAR(254) NOT NULL,
  location VARCHAR(100) NOT NULL,
  source VARCHAR(100) NOT NULL,
  message TEXT NOT NULL,
  page_path VARCHAR(512) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_website_contact_inquiries_city_created (city_id, created_at),
  INDEX idx_website_contact_inquiries_phone (phone_number),
  INDEX idx_website_contact_inquiries_email (email),
  CONSTRAINT fk_website_contact_inquiries_city
    FOREIGN KEY (city_id) REFERENCES cities(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
