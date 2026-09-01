#!/usr/bin/env bun
/**
 * Notion Database Validation Script
 * Verifica que tu BD de Notion tenga la estructura REQUERIDA para test-genesis
 *
 * Uso: bun scripts/notion-bd-validate.ts
 *
 * Salida: Lista de propiedades FALTANTES o MALCONFIGURADAS
 */

import { config } from '@variables';

interface PropertyCheck {
  name: string
  type: string
  required: boolean
  found: boolean
  message: string
}

async function validateNotionDatabase(): Promise<void> {
  const token = config.tms.notion.apiToken;
  const databaseId = config.tms.notion.databaseId;

  if (!token || !databaseId) {
    console.error('❌ NOTION_API_TOKEN or NOTION_DATABASE_ID not configured');
    console.error('   Set env vars and try again:');
    console.error('   export NOTION_API_TOKEN="secret_..."');
    console.error('   export NOTION_DATABASE_ID="abc123-xyz456..."');
    process.exit(1);
  }

  console.log('🔍 Validating Notion Database Structure...\n');
  console.log(`   Database ID: ${databaseId.substring(0, 8)}...`);

  try {
    // Fetch database schema
    const schemaResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
    });

    if (!schemaResponse.ok) {
      if (schemaResponse.status === 401) {
        console.error('❌ Unauthorized: Invalid NOTION_API_TOKEN');
      }
      else if (schemaResponse.status === 404) {
        console.error('❌ Not found: Invalid NOTION_DATABASE_ID');
      }
      else {
        console.error(`❌ Failed to fetch database: ${schemaResponse.statusText}`);
      }
      process.exit(1);
    }

    const schema = (await schemaResponse.json()) as {
      properties: Record<string, { type: string, name: string }>
    };

    // Define required properties
    const requiredProperties: PropertyCheck[] = [
      { name: 'Title', type: 'title', required: true, found: false, message: '' },
      { name: 'Type', type: 'select', required: true, found: false, message: '' },
      { name: 'Status', type: 'select', required: true, found: false, message: '' },
    ];

    const optionalProperties: PropertyCheck[] = [
      { name: 'Description', type: 'rich_text', required: false, found: false, message: '' },
      { name: 'Severity', type: 'select', required: false, found: false, message: '' },
      { name: 'Parent Issue', type: 'relation', required: false, found: false, message: '' },
      { name: 'Tests', type: 'relation', required: false, found: false, message: '' },
      { name: 'Test Sets', type: 'relation', required: false, found: false, message: '' },
      { name: 'Test Plans', type: 'relation', required: false, found: false, message: '' },
    ];

    const allChecks = [...requiredProperties, ...optionalProperties];

    // Check each property
    for (const check of allChecks) {
      const found = Object.entries(schema.properties).find(
        ([_, p]) => p.type === check.type && p.name.toLowerCase() === check.name.toLowerCase(),
      );

      check.found = !!found;
      check.message = found ? `✅ Found (type: ${check.type})` : '❌ Missing';
    }

    // Print results
    console.log('📋 REQUIRED Properties:\n');
    for (const check of requiredProperties) {
      const icon = check.found ? '✅' : '❌';
      console.log(`   ${icon} ${check.name.padEnd(20)} ${check.message}`);
    }

    console.log('\n📋 OPTIONAL Properties (for ISTQB hierarchy):\n');
    for (const check of optionalProperties) {
      const icon = check.found ? '✅' : '⚠️';
      console.log(`   ${icon} ${check.name.padEnd(20)} ${check.message}`);
    }

    // Summary
    const missingRequired = requiredProperties.filter(p => !p.found);
    const missingOptional = optionalProperties.filter(p => !p.found);

    console.log(`\n${'='.repeat(60)}`);

    if (missingRequired.length === 0) {
      console.log('✅ DATABASE STRUCTURE VALID');
      console.log('   All required properties exist');
      if (missingOptional.length > 0) {
        console.log(`   ⚠️  ${missingOptional.length} optional properties missing (ISTQB hierarchy may be limited)`);
      }
    }
    else {
      console.log('❌ DATABASE STRUCTURE INCOMPLETE');
      console.log(`   Missing ${missingRequired.length} REQUIRED properties:`);
      for (const check of missingRequired) {
        console.log(`      - ${check.name} (type: ${check.type})`);
      }
      console.log('\n   Action: Create these properties in your Notion database and try again');
    }

    console.log('='.repeat(60));

    // List all existing properties for debugging
    console.log('\n📚 All Existing Properties in Database:\n');
    for (const [_key, prop] of Object.entries(schema.properties)) {
      console.log(`   - ${prop.name} (type: ${prop.type})`);
    }

    process.exit(missingRequired.length === 0 ? 0 : 1);
  }
  catch (error) {
    console.error('❌ Connection error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// Run validation
void validateNotionDatabase();
