import React, { useState } from 'react';
import { PHP_BACKEND_BUNDLE } from '../data/phpBackendBundle';
import {
  Server,
  FileCode,
  Download,
  Copy,
  Check,
  X,
  Terminal,
  Database,
  Layers,
  ChevronRight,
  ExternalLink,
  Shield,
  Box,
} from 'lucide-react';

interface PhpBackendModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PhpBackendModal: React.FC<PhpBackendModalProps> = ({ isOpen, onClose }) => {
  const [selectedFileIndex, setSelectedFileIndex] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'files' | 'vps_guide' | 'docker_guide'>('files');

  if (!isOpen) return null;

  const currentFile = PHP_BACKEND_BUNDLE[selectedFileIndex] || PHP_BACKEND_BUNDLE[0];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadAll = () => {
    // Generate combined bundle or trigger downloads
    const blob = new Blob([currentFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFile.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-5xl h-[85vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-white text-base flex items-center gap-2">
                Self-Hosting PHP & MySQL Backend Hub
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  LAMP / VPS Ready
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Production-ready PHP 8+ REST controllers, MySQL EAV schema, and Docker deployment bundle
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 bg-slate-800 rounded-lg text-xs">
              <button
                onClick={() => setActiveTab('files')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${
                  activeTab === 'files' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                PHP/SQL Source Files ({PHP_BACKEND_BUNDLE.length})
              </button>
              <button
                onClick={() => setActiveTab('vps_guide')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${
                  activeTab === 'vps_guide' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                VPS LAMP Setup Guide
              </button>
              <button
                onClick={() => setActiveTab('docker_guide')}
                className={`px-3 py-1.5 rounded-md font-medium transition ${
                  activeTab === 'docker_guide' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Docker / XAMPP Guide
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {activeTab === 'files' ? (
          <div className="flex-1 flex overflow-hidden">
            {/* File List Sidebar */}
            <div className="w-72 bg-slate-950/60 border-r border-slate-800/80 flex flex-col h-full">
              <div className="p-3 border-b border-slate-800/60">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Deployment Files
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin scrollbar-thumb-slate-800">
                {PHP_BACKEND_BUNDLE.map((file, idx) => {
                  const isSelected = selectedFileIndex === idx;
                  const isSql = file.name.endsWith('.sql');
                  const isDocker = file.name.includes('docker') || file.name.includes('Dockerfile');
                  const isPhp = file.name.endsWith('.php');

                  return (
                    <button
                      key={file.path}
                      onClick={() => {
                        setSelectedFileIndex(idx);
                        setCopied(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-mono transition flex items-center gap-2 ${
                        isSelected
                          ? 'bg-indigo-600/30 text-indigo-200 border border-indigo-500/50'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {isSql ? (
                        <Database className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : isDocker ? (
                        <Box className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      ) : (
                        <FileCode className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                      <div className="truncate min-w-0">
                        <span className="block truncate font-semibold">{file.name}</span>
                        <span className="text-[10px] text-slate-500 truncate block font-sans">
                          {file.description}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Code Previewer */}
            <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden">
              {/* File Info Bar */}
              <div className="px-5 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-indigo-300 font-semibold">{currentFile.path}</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-400">{currentFile.description}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium transition"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy Code'}</span>
                  </button>

                  <button
                    onClick={handleDownloadAll}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download File</span>
                  </button>
                </div>
              </div>

              {/* Code Content */}
              <div className="flex-1 overflow-auto p-4 font-mono text-xs text-slate-300 bg-slate-950/90 scrollbar-thin scrollbar-thumb-slate-800 leading-relaxed">
                <pre className="select-text">
                  <code>{currentFile.content}</code>
                </pre>
              </div>
            </div>
          </div>
        ) : activeTab === 'vps_guide' ? (
          /* VPS LAMP GUIDE */
          <div className="flex-1 overflow-y-auto p-8 max-w-3xl mx-auto space-y-6 text-xs text-slate-300">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Terminal className="w-5 h-5 text-emerald-400" />
                Step-by-Step LAMP VPS Deployment Guide
              </h3>
              <p className="text-slate-400">
                Deploy this backend on your Ubuntu / Debian VPS with Apache, MySQL 8.0, and PHP 8.2+ in under 5 minutes.
              </p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <span className="font-bold text-white uppercase text-[11px] text-emerald-400">
                  Step 1: Install Apache, MySQL & PHP
                </span>
                <pre className="p-3 bg-slate-900 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto select-text">
                  sudo apt update && sudo apt install -y apache2 mysql-server php8.2 php8.2-mysql php8.2-pdo php8.2-mbstring php8.2-json libapache2-mod-php
                </pre>
              </div>

              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <span className="font-bold text-white uppercase text-[11px] text-emerald-400">
                  Step 2: Create MySQL Database & User
                </span>
                <pre className="p-3 bg-slate-900 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto select-text">
{`sudo mysql -u root
CREATE DATABASE workspace_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'workspace_user'@'localhost' IDENTIFIED BY 'YourStrongPassword123!';
GRANT ALL PRIVILEGES ON workspace_db.* TO 'workspace_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;`}
                </pre>
              </div>

              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <span className="font-bold text-white uppercase text-[11px] text-emerald-400">
                  Step 3: Import schema.sql
                </span>
                <pre className="p-3 bg-slate-900 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto select-text">
                  mysql -u workspace_user -p workspace_db &lt; schema.sql
                </pre>
              </div>

              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <span className="font-bold text-white uppercase text-[11px] text-emerald-400">
                  Step 4: Copy PHP Files & Enable Mod Rewrite
                </span>
                <pre className="p-3 bg-slate-900 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto select-text">
{`sudo cp -r api /var/www/html/
sudo a2enmod rewrite
sudo systemctl restart apache2`}
                </pre>
              </div>
            </div>
          </div>
        ) : (
          /* DOCKER / XAMPP GUIDE */
          <div className="flex-1 overflow-y-auto p-8 max-w-3xl mx-auto space-y-6 text-xs text-slate-300">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Box className="w-5 h-5 text-sky-400" />
                Docker & XAMPP Local Testing Guide
              </h3>
              <p className="text-slate-400">
                Instantly spin up the entire PHP 8.2 & MySQL 8.0 backend with a single Docker command.
              </p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <span className="font-bold text-white uppercase text-[11px] text-sky-400">
                  Option A: Spin up with Docker Compose
                </span>
                <p className="text-slate-400">Place docker-compose.yml, Dockerfile, and schema.sql in a folder and run:</p>
                <pre className="p-3 bg-slate-900 rounded-lg font-mono text-[11px] text-slate-300 select-text">
                  docker-compose up -d --build
                </pre>
                <p className="text-slate-400 text-[11px]">
                  Your REST API will be instantly accessible at <code className="text-sky-300">http://localhost:8080/api/</code>
                </p>
              </div>

              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <span className="font-bold text-white uppercase text-[11px] text-sky-400">
                  Option B: Testing with XAMPP
                </span>
                <p className="text-slate-400">
                  1. Copy the <code className="text-slate-200">api</code> folder into your XAMPP <code className="text-slate-200">htdocs/</code> directory.
                  <br />
                  2. Open phpMyAdmin at <code className="text-slate-200">http://localhost/phpmyadmin</code>, create a database named <code className="text-slate-200">workspace_db</code>, and import <code className="text-slate-200">schema.sql</code>.
                  <br />
                  3. In <code className="text-slate-200">api/config/database.php</code>, set DB_USER='root' and DB_PASS=''.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/70 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Architecture: Unified EAV Relational Engine with Foreign Keys</span>
          </div>
          <span className="font-mono text-[11px]">PHP 8.2+ • MySQL 8.0 • Apache 2.4</span>
        </div>
      </div>
    </div>
  );
};
