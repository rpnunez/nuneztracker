export interface PhpFileEntry {
  path: string;
  name: string;
  language: 'php' | 'sql' | 'yaml' | 'bash' | 'markdown';
  description: string;
  content: string;
}

export const PHP_BACKEND_BUNDLE: PhpFileEntry[] = [
  {
    path: 'schema.sql',
    name: 'schema.sql',
    language: 'sql',
    description: 'Complete MySQL DDL table schema with foreign keys, indexes, and initial default types/fields',
    content: `-- ==============================================================================
-- Modular Workspace & Schema Engine - MySQL Database Schema
-- Compatible with MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+, XAMPP, LAMP, Docker
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS \`modular_workspace\` 
  DEFAULT CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

USE \`modular_workspace\`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS \`record_relationships\`;
DROP TABLE IF EXISTS \`records\`;
DROP TABLE IF EXISTS \`templates\`;
DROP TABLE IF EXISTS \`custom_fields\`;
DROP TABLE IF EXISTS \`data_types\`;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. DATA TYPES (Entities: Tasks, Notes, Projects, Events, Custom user types)
CREATE TABLE \`data_types\` (
  \`id\` VARCHAR(64) NOT NULL,
  \`name\` VARCHAR(128) NOT NULL,
  \`singular_name\` VARCHAR(128) NOT NULL,
  \`description\` TEXT NULL,
  \`icon\` VARCHAR(64) DEFAULT 'Folder',
  \`color\` VARCHAR(32) DEFAULT 'indigo',
  \`is_system\` TINYINT(1) DEFAULT 0,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. CUSTOM FIELDS (Dynamic schema attributes per data type)
CREATE TABLE \`custom_fields\` (
  \`id\` VARCHAR(64) NOT NULL,
  \`data_type_id\` VARCHAR(64) NOT NULL,
  \`name\` VARCHAR(128) NOT NULL,
  \`type\` ENUM('text', 'number', 'date', 'datetime', 'boolean', 'select', 'multiselect', 'markdown', 'relationship', 'currency', 'email', 'url') NOT NULL DEFAULT 'text',
  \`description\` TEXT NULL,
  \`options\` JSON NULL COMMENT 'Stores select items or relationship target configs',
  \`relationship_target_type\` VARCHAR(64) NULL,
  \`relationship_type\` ENUM('one-to-one', 'one-to-many', 'many-to-one', 'many-to-many') DEFAULT 'many-to-one',
  \`default_value\` JSON NULL,
  \`is_required\` TINYINT(1) DEFAULT 0,
  \`is_list_visible\` TINYINT(1) DEFAULT 1,
  \`sort_order\` INT DEFAULT 0,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_cf_datatype\` (\`data_type_id\`),
  CONSTRAINT \`fk_cf_datatype\` FOREIGN KEY (\`data_type_id\`) REFERENCES \`data_types\` (\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. OBJECT TEMPLATES (Predefined initial blueprints for quick creation)
CREATE TABLE \`templates\` (
  \`id\` VARCHAR(64) NOT NULL,
  \`data_type_id\` VARCHAR(64) NOT NULL,
  \`name\` VARCHAR(128) NOT NULL,
  \`description\` TEXT NULL,
  \`icon\` VARCHAR(64) DEFAULT 'FileText',
  \`default_values\` JSON NOT NULL,
  \`is_default\` TINYINT(1) DEFAULT 0,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_tmpl_datatype\` (\`data_type_id\`),
  CONSTRAINT \`fk_tmpl_datatype\` FOREIGN KEY (\`data_type_id\`) REFERENCES \`data_types\` (\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. RECORDS (The polymorphic object storage holding custom field values)
CREATE TABLE \`records\` (
  \`id\` VARCHAR(64) NOT NULL,
  \`data_type_id\` VARCHAR(64) NOT NULL,
  \`template_id\` VARCHAR(64) NULL,
  \`title\` VARCHAR(255) NOT NULL,
  \`fields\` JSON NOT NULL COMMENT 'Polymorphic key-value pairs matching custom_fields',
  \`is_archived\` TINYINT(1) DEFAULT 0,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_rec_datatype\` (\`data_type_id\`),
  INDEX \`idx_rec_created\` (\`created_at\`),
  CONSTRAINT \`fk_rec_datatype\` FOREIGN KEY (\`data_type_id\`) REFERENCES \`data_types\` (\`id\`) ON DELETE CASCADE,
  CONSTRAINT \`fk_rec_template\` FOREIGN KEY (\`template_id\`) REFERENCES \`templates\` (\`id\`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. RELATIONSHIPS (Bi-directional graph table linking objects across any data type)
CREATE TABLE \`record_relationships\` (
  \`id\` VARCHAR(64) NOT NULL,
  \`source_record_id\` VARCHAR(64) NOT NULL,
  \`source_type_id\` VARCHAR(64) NOT NULL,
  \`target_record_id\` VARCHAR(64) NOT NULL,
  \`target_type_id\` VARCHAR(64) NOT NULL,
  \`field_id\` VARCHAR(64) NOT NULL,
  \`created_at\` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  INDEX \`idx_rel_source\` (\`source_record_id\`),
  INDEX \`idx_rel_target\` (\`target_record_id\`),
  CONSTRAINT \`fk_rel_source\` FOREIGN KEY (\`source_record_id\`) REFERENCES \`records\` (\`id\`) ON DELETE CASCADE,
  CONSTRAINT \`fk_rel_target\` FOREIGN KEY (\`target_record_id\`) REFERENCES \`records\` (\`id\`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- INITIAL CORE SEED DATA
-- ==============================================================================

INSERT INTO \`data_types\` (\`id\`, \`name\`, \`singular_name\`, \`description\`, \`icon\`, \`color\`, \`is_system\`) VALUES
('projects', 'Projects', 'Project', 'High-level initiatives, epics, milestones, and client engagements.', 'FolderKanban', 'indigo', 1),
('tasks', 'Tasks', 'Task', 'Actionable todo items, sprint backlogs, and recurring duties.', 'CheckSquare', 'emerald', 1),
('notes', 'Notes', 'Note', 'Knowledge base docs, meeting minutes, quick scratchpads, and ideas.', 'FileText', 'amber', 1),
('events', 'Events', 'Event', 'Scheduled milestones, demos, team syncs, and deadlines.', 'Calendar', 'rose', 0);

INSERT INTO \`custom_fields\` (\`id\`, \`data_type_id\`, \`name\`, \`type\`, \`options\`, \`default_value\`, \`is_required\`, \`is_list_visible\`, \`sort_order\`) VALUES
('proj_status', 'projects', 'Status', 'select', '[{"value":"planning","label":"Planning","color":"slate"},{"value":"in_progress","label":"In Progress","color":"blue"},{"value":"completed","label":"Completed","color":"emerald"}]', '"planning"', 1, 1, 1),
('proj_lead', 'projects', 'Lead', 'text', NULL, '"Alex Carter"', 0, 1, 2),
('proj_budget', 'projects', 'Budget ($)', 'currency', NULL, '15000', 0, 1, 3),
('task_status', 'tasks', 'Status', 'select', '[{"value":"todo","label":"To Do","color":"slate"},{"value":"in_progress","label":"In Progress","color":"blue"},{"value":"done","label":"Done","color":"emerald"}]', '"todo"', 1, 1, 1),
('task_priority', 'tasks', 'Priority', 'select', '[{"value":"low","label":"Low","color":"slate"},{"value":"medium","label":"Medium","color":"sky"},{"value":"high","label":"High","color":"amber"},{"value":"urgent","label":"Urgent","color":"rose"}]', '"medium"', 0, 1, 2),
('task_project_rel', 'tasks', 'Associated Project', 'relationship', '{"targetTypeId":"projects","relationType":"many-to-one"}', NULL, 0, 1, 3),
('task_due_date', 'tasks', 'Due Date', 'date', NULL, '""', 0, 1, 4),
('note_content', 'notes', 'Note Body', 'markdown', NULL, '""', 0, 0, 1),
('note_project_rel', 'notes', 'Associated Project', 'relationship', '{"targetTypeId":"projects","relationType":"many-to-one"}', NULL, 0, 1, 2),
('note_category', 'notes', 'Category', 'select', '[{"value":"meeting","label":"Meeting"},{"value":"idea","label":"Idea"},{"value":"architecture","label":"Architecture"}]', '"idea"', 0, 1, 3),
('note_due_date', 'notes', 'Action Due Date', 'date', NULL, '""', 0, 1, 4),
('note_recurring', 'notes', 'Recurring Reminder', 'select', '[{"value":"none","label":"None"},{"value":"daily","label":"Daily"},{"value":"weekly","label":"Weekly"},{"value":"monthly","label":"Monthly"}]', '"none"', 0, 1, 5);
`,
  },
  {
    path: 'api/config.php',
    name: 'config.php',
    language: 'php',
    description: 'PDO Database connection singleton supporting environment variables, XAMPP, and LAMP VPS',
    content: `<?php
/**
 * Database Configuration & PDO Factory
 * Supports both direct credentials and Environment Variables (Docker / .env)
 */

declare(strict_types=1);

class Database {
    private static ?PDO $instance = null;

    public static function getConnection(): PDO {
        if (self::$instance === null) {
            $host = getenv('DB_HOST') ?: '127.0.0.1';
            $port = getenv('DB_PORT') ?: '3306';
            $dbname = getenv('DB_NAME') ?: 'modular_workspace';
            $user = getenv('DB_USER') ?: 'root';
            $pass = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';
            $charset = 'utf8mb4';

            $dsn = "mysql:host={$host};port={$port};dbname={$dbname};charset={$charset}";

            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ];

            try {
                self::$instance = new PDO($dsn, $user, $pass, $options);
            } catch (PDOException $e) {
                http_response_code(500);
                echo json_encode([
                    'success' => false,
                    'error' => 'Database connection failed: ' . $e->getMessage()
                ]);
                exit;
            }
        }

        return self::$instance;
    }
}
`,
  },
  {
    path: 'api/index.php',
    name: 'index.php',
    language: 'php',
    description: 'REST API Front Controller & Router handling all /api/v1 endpoints with JSON responses & CORS',
    content: `<?php
/**
 * Modular Workspace REST API Front Controller
 * Routes all incoming requests to appropriate controllers
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/controllers/DataTypesController.php';
require_once __DIR__ . '/controllers/FieldsController.php';
require_once __DIR__ . '/controllers/TemplatesController.php';
require_once __DIR__ . '/controllers/RecordsController.php';
require_once __DIR__ . '/controllers/RelationshipsController.php';

$requestUri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$method = $_SERVER['REQUEST_METHOD'];

// Normalize path: e.g. /api/v1/records/rec_123 -> ['api', 'v1', 'records', 'rec_123']
$path = trim(str_replace('/api/v1', '', $requestUri), '/');
$segments = $path !== '' ? explode('/', $path) : [];
$resource = $segments[0] ?? '';
$id = $segments[1] ?? null;

$db = Database::getConnection();

try {
    switch ($resource) {
        case 'data-types':
            $controller = new DataTypesController($db);
            $controller->handle($method, $id);
            break;

        case 'fields':
            $controller = new FieldsController($db);
            $controller->handle($method, $id);
            break;

        case 'templates':
            $controller = new TemplatesController($db);
            $controller->handle($method, $id);
            break;

        case 'records':
            $controller = new RecordsController($db);
            $controller->handle($method, $id);
            break;

        case 'relationships':
            $controller = new RelationshipsController($db);
            $controller->handle($method, $id);
            break;

        case 'stats':
            $stmt = $db->query("
                SELECT 
                  (SELECT COUNT(*) FROM data_types) as total_types,
                  (SELECT COUNT(*) FROM custom_fields) as total_fields,
                  (SELECT COUNT(*) FROM templates) as total_templates,
                  (SELECT COUNT(*) FROM records) as total_records,
                  (SELECT COUNT(*) FROM record_relationships) as total_relationships
            ");
            echo json_encode(['success' => true, 'data' => $stmt->fetch()]);
            break;

        default:
            http_response_code(404);
            echo json_encode([
                'success' => false,
                'error' => 'API endpoint not found',
                'requested_resource' => $resource
            ]);
            break;
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
`,
  },
  {
    path: 'api/controllers/DataTypesController.php',
    name: 'DataTypesController.php',
    language: 'php',
    description: 'PHP Controller for managing dynamic Data Types (CRUD + schema introspection)',
    content: `<?php
declare(strict_types=1);

class DataTypesController {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function handle(string $method, ?string $id): void {
        switch ($method) {
            case 'GET':
                if ($id) {
                    $this->getOne($id);
                } else {
                    $this->getAll();
                }
                break;
            case 'POST':
                $this->create();
                break;
            case 'PUT':
                $this->update($id);
                break;
            case 'DELETE':
                $this->delete($id);
                break;
            default:
                http_response_code(405);
                echo json_encode(['error' => 'Method Not Allowed']);
        }
    }

    private function getAll(): void {
        $stmt = $this->db->query("SELECT * FROM data_types ORDER BY is_system DESC, name ASC");
        $types = $stmt->fetchAll();
        foreach ($types as &$t) {
            $t['isSystem'] = (bool)$t['is_system'];
            $t['singularName'] = $t['singular_name'];
        }
        echo json_encode(['success' => true, 'data' => $types]);
    }

    private function getOne(string $id): void {
        $stmt = $this->db->prepare("SELECT * FROM data_types WHERE id = ?");
        $stmt->execute([$id]);
        $type = $stmt->fetch();
        if (!$type) {
            http_response_code(404);
            echo json_encode(['error' => 'Data type not found']);
            return;
        }
        $type['isSystem'] = (bool)$type['is_system'];
        $type['singularName'] = $type['singular_name'];
        echo json_encode(['success' => true, 'data' => $type]);
    }

    private function create(): void {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '', $input['id'] ?? $input['name']));
        $stmt = $this->db->prepare("
            INSERT INTO data_types (id, name, singular_name, description, icon, color, is_system)
            VALUES (?, ?, ?, ?, ?, ?, 0)
        ");
        $stmt->execute([
            $id,
            $input['name'],
            $input['singularName'] ?? $input['name'],
            $input['description'] ?? '',
            $input['icon'] ?? 'Folder',
            $input['color'] ?? 'indigo'
        ]);
        echo json_encode(['success' => true, 'id' => $id]);
    }

    private function update(?string $id): void {
        if (!$id) { http_response_code(400); return; }
        $input = json_decode(file_get_contents('php://input'), true);
        $stmt = $this->db->prepare("
            UPDATE data_types 
            SET name = ?, singular_name = ?, description = ?, icon = ?, color = ?
            WHERE id = ?
        ");
        $stmt->execute([
            $input['name'],
            $input['singularName'] ?? $input['name'],
            $input['description'] ?? '',
            $input['icon'] ?? 'Folder',
            $input['color'] ?? 'indigo',
            $id
        ]);
        echo json_encode(['success' => true]);
    }

    private function delete(?string $id): void {
        if (!$id) { http_response_code(400); return; }
        $stmt = $this->db->prepare("DELETE FROM data_types WHERE id = ? AND is_system = 0");
        $stmt->execute([$id]);
        echo json_encode(['success' => true]);
    }
}
`,
  },
  {
    path: 'api/controllers/RecordsController.php',
    name: 'RecordsController.php',
    language: 'php',
    description: 'PHP Controller for managing polymorphic Records, custom field validation, and relationship updates',
    content: `<?php
declare(strict_types=1);

class RecordsController {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    public function handle(string $method, ?string $id): void {
        switch ($method) {
            case 'GET':
                if ($id) {
                    $this->getOne($id);
                } else {
                    $this->getAll();
                }
                break;
            case 'POST':
                $this->create();
                break;
            case 'PUT':
                $this->update($id);
                break;
            case 'DELETE':
                $this->delete($id);
                break;
            default:
                http_response_code(405);
                echo json_encode(['error' => 'Method Not Allowed']);
        }
    }

    private function getAll(): void {
        $dataTypeId = $_GET['dataTypeId'] ?? null;
        if ($dataTypeId) {
            $stmt = $this->db->prepare("SELECT * FROM records WHERE data_type_id = ? AND is_archived = 0 ORDER BY created_at DESC");
            $stmt->execute([$dataTypeId]);
        } else {
            $stmt = $this->db->query("SELECT * FROM records WHERE is_archived = 0 ORDER BY created_at DESC");
        }
        $records = $stmt->fetchAll();
        foreach ($records as &$r) {
            $r['fields'] = json_decode($r['fields'] ?? '{}', true);
            $r['dataTypeId'] = $r['data_type_id'];
            $r['templateId'] = $r['template_id'];
            $r['createdAt'] = $r['created_at'];
            $r['updatedAt'] = $r['updated_at'];
        }
        echo json_encode(['success' => true, 'data' => $records]);
    }

    private function getOne(string $id): void {
        $stmt = $this->db->prepare("SELECT * FROM records WHERE id = ?");
        $stmt->execute([$id]);
        $r = $stmt->fetch();
        if (!$r) {
            http_response_code(404);
            echo json_encode(['error' => 'Record not found']);
            return;
        }
        $r['fields'] = json_decode($r['fields'] ?? '{}', true);
        $r['dataTypeId'] = $r['data_type_id'];
        $r['templateId'] = $r['template_id'];
        echo json_encode(['success' => true, 'data' => $r]);
    }

    private function create(): void {
        $input = json_decode(file_get_contents('php://input'), true);
        $id = $input['id'] ?? ('rec_' . bin2hex(random_bytes(6)));
        $fieldsJson = json_encode($input['fields'] ?? new stdClass());

        $stmt = $this->db->prepare("
            INSERT INTO records (id, data_type_id, template_id, title, fields)
            VALUES (?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $id,
            $input['dataTypeId'],
            $input['templateId'] ?? null,
            $input['title'],
            $fieldsJson
        ]);

        // Sync relationships if any relationship fields were set
        $this->syncRelationships($id, $input['dataTypeId'], $input['fields'] ?? []);

        echo json_encode(['success' => true, 'id' => $id]);
    }

    private function update(?string $id): void {
        if (!$id) { http_response_code(400); return; }
        $input = json_decode(file_get_contents('php://input'), true);
        $fieldsJson = json_encode($input['fields'] ?? new stdClass());

        $stmt = $this->db->prepare("
            UPDATE records 
            SET title = ?, fields = ?, template_id = ?
            WHERE id = ?
        ");
        $stmt->execute([
            $input['title'],
            $fieldsJson,
            $input['templateId'] ?? null,
            $id
        ]);

        $this->syncRelationships($id, $input['dataTypeId'] ?? '', $input['fields'] ?? []);

        echo json_encode(['success' => true]);
    }

    private function syncRelationships(string $recordId, string $dataTypeId, array $fields): void {
        // Clear previous relationships where this record is source
        $del = $this->db->prepare("DELETE FROM record_relationships WHERE source_record_id = ?");
        $del->execute([$recordId]);

        foreach ($fields as $fieldKey => $val) {
            if (empty($val)) continue;
            // Check if field is relationship
            $cfStmt = $this->db->prepare("SELECT * FROM custom_fields WHERE id = ? AND type = 'relationship'");
            $cfStmt->execute([$fieldKey]);
            $cf = $cfStmt->fetch();
            if ($cf) {
                $opts = json_decode($cf['options'] ?? '{}', true);
                $targetTypeId = $opts['targetTypeId'] ?? 'projects';
                $targetIds = is_array($val) ? $val : [$val];
                foreach ($targetIds as $tid) {
                    if (!$tid) continue;
                    $ins = $this->db->prepare("
                        INSERT INTO record_relationships (id, source_record_id, source_type_id, target_record_id, target_type_id, field_id)
                        VALUES (?, ?, ?, ?, ?, ?)
                    ");
                    $ins->execute([
                        'rel_' . bin2hex(random_bytes(6)),
                        $recordId,
                        $dataTypeId,
                        $tid,
                        $targetTypeId,
                        $fieldKey
                    ]);
                }
            }
        }
    }

    private function delete(?string $id): void {
        if (!$id) { http_response_code(400); return; }
        $stmt = $this->db->prepare("DELETE FROM records WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(['success' => true]);
    }
}
`,
  },
  {
    path: 'docker-compose.yml',
    name: 'docker-compose.yml',
    language: 'yaml',
    description: 'Ready-to-run Docker Compose definition (PHP 8.2 Apache + MySQL 8.0 + phpMyAdmin)',
    content: `version: '3.8'

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: workspace_php_app
    restart: always
    ports:
      - "8080:80"
    environment:
      - DB_HOST=db
      - DB_PORT=3306
      - DB_NAME=modular_workspace
      - DB_USER=workspace_user
      - DB_PASS=secretpassword
    depends_on:
      - db
    volumes:
      - ./api:/var/www/html/api
      - ./dist:/var/www/html/public

  db:
    image: mysql:8.0
    container_name: workspace_mysql_db
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: rootpassword
      MYSQL_DATABASE: modular_workspace
      MYSQL_USER: workspace_user
      MYSQL_PASSWORD: secretpassword
    ports:
      - "3306:3306"
    volumes:
      - db_data:/var/lib/mysql
      - ./schema.sql:/docker-entrypoint-initdb.d/init.sql

  phpmyadmin:
    image: phpmyadmin/phpmyadmin
    container_name: workspace_phpmyadmin
    restart: always
    ports:
      - "8081:80"
    environment:
      PMA_HOST: db
      PMA_USER: root
      PMA_PASSWORD: rootpassword
    depends_on:
      - db

volumes:
  db_data:
`,
  },
  {
    path: 'Dockerfile',
    name: 'Dockerfile',
    language: 'bash',
    description: 'Production Dockerfile for PHP 8.2 with PDO MySQL and Apache mod_rewrite enabled',
    content: `FROM php:8.2-apache

# Install PDO MySQL extensions
RUN docker-php-ext-install pdo pdo_mysql

# Enable Apache Rewrite Module
RUN a2enmod rewrite headers

# Copy VirtualHost configuration
COPY ./vhost.conf /etc/apache2/sites-available/000-default.conf

# Set working directory
WORKDIR /var/www/html

EXPOSE 80
CMD ["apache2-foreground"]
`,
  },
  {
    path: 'DEPLOY_VPS.md',
    name: 'DEPLOY_VPS.md',
    language: 'markdown',
    description: 'Step-by-step 5-minute deployment guide for Ubuntu/Debian LAMP VPS or XAMPP',
    content: `# 🚀 Self-Hosting on LAMP VPS & XAMPP Guide

Follow these quick instructions to self-host this **Modular Workspace & Schema Engine** on your VPS or local XAMPP.

---

## Method A: Ubuntu / Debian LAMP VPS (Recommended)

### Step 1: Install LAMP Stack
\`\`\`bash
sudo apt update && sudo apt install -y apache2 mysql-server php php-mysql php-json libapache2-mod-php
sudo a2enmod rewrite headers
sudo systemctl restart apache2
\`\`\`

### Step 2: Import MySQL Database Schema
\`\`\`bash
mysql -u root -p < schema.sql
\`\`\`

### Step 3: Copy Files to Web Root
\`\`\`bash
# Place your built React frontend in /var/www/html and API in /var/www/html/api
sudo cp -r dist/* /var/www/html/
sudo cp -r api /var/www/html/
sudo chown -R www-data:www-data /var/www/html
\`\`\`

### Step 4: Configure Apache VirtualHost
Enable \`AllowOverride All\` in \`/etc/apache2/sites-available/000-default.conf\` and restart Apache.

---

## Method B: 1-Click Docker Compose
\`\`\`bash
docker compose up -d --build
\`\`\`
- Web UI: \`http://your-vps-ip:8080\`
- phpMyAdmin: \`http://your-vps-ip:8081\`
`,
  },
];
