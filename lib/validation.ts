import { z } from 'zod';

/**
 * Validates insertValues tool parameters to ensure complete column/row fills
 */
export interface ValidationContext {
  spreadsheetData?: any;
  expectedRowCount?: number;
  expectedColCount?: number;
}

/**
 * Result of tool parameter validation
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  suggestedFix?: {
    values: (string | number)[][];
    message: string;
  };
}

/**
 * Validates insertValues parameters for complete fills
 */
export function validateInsertValues(
  startCell: string,
  values: (string | number)[][],
  context: ValidationContext = {}
): ValidationResult {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: []
  };

  // Basic format validation
  if (!Array.isArray(values) || values.length === 0) {
    result.isValid = false;
    result.errors.push('Values must be a non-empty 2D array');
    return result;
  }

  // Check for consistent row lengths
  const firstRowLength = values[0]?.length || 0;
  const inconsistentRows = values.filter((row, idx) => 
    row.length !== firstRowLength
  );

  if (inconsistentRows.length > 0) {
    result.warnings.push(
      `${inconsistentRows.length} rows have inconsistent column counts`
    );
  }

  // Context-based validation
  if (context.spreadsheetData) {
    const activeSheet = context.spreadsheetData.sheets?.[0];
    if (activeSheet) {
      validateAgainstSheet(values, activeSheet, result, context);
    }
  }

  return result;
}

/**
 * Validates values against existing sheet structure
 */
function validateAgainstSheet(
  values: (string | number)[][],
  sheet: any,
  result: ValidationResult,
  context: ValidationContext
): void {
  const existingRowCount = sheet.rowCount;
  const existingData = sheet.data || [];
  
  // Find actual data bounds (excluding headers)
  const dataStartRow = hasHeaders(existingData) ? 1 : 0;
  const actualDataRows = existingRowCount - dataStartRow;

  // Check if we're adding a column and need to fill all existing rows
  if (values.length === 1 && values[0].length === 1) {
    // Single cell - likely not a column fill issue
    return;
  }

  // Column fill validation
  if (values[0].length === 1 && actualDataRows > 0) {
    const providedRows = values.length;
    
    // For headers: expect header + all data rows
    const expectedRows = hasHeaders(existingData) 
      ? actualDataRows + 1 
      : actualDataRows;

    if (providedRows < expectedRows) {
      result.isValid = false;
      result.errors.push(
        `Incomplete column fill: provided ${providedRows} values but need ${expectedRows} ` +
        `(${actualDataRows} data rows${hasHeaders(existingData) ? ' + 1 header' : ''})`
      );

      // Generate suggested fix
      result.suggestedFix = generateColumnFill(values, expectedRows, existingData);
    }
  }

  // Row fill validation for multi-column additions
  if (values.length === 1 && values[0].length > 1) {
    // This is a row - validate against existing column structure
    const existingColCount = sheet.colCount;
    if (values[0].length !== existingColCount) {
      result.warnings.push(
        `Row has ${values[0].length} columns but sheet has ${existingColCount} columns`
      );
    }
  }
}

/**
 * Detects if the first row contains headers
 */
function hasHeaders(data: any[][]): boolean {
  if (!data || data.length === 0) return false;
  
  const firstRow = data[0];
  if (!firstRow) return false;

  // Simple heuristic: if first row contains strings and second row contains numbers
  const firstRowTypes = firstRow.map(cell => typeof cell);
  const hasStrings = firstRowTypes.includes('string');
  
  if (data.length > 1) {
    const secondRow = data[1];
    const secondRowTypes = secondRow?.map(cell => typeof cell) || [];
    const hasNumbers = secondRowTypes.includes('number');
    
    return hasStrings && hasNumbers;
  }

  return hasStrings;
}

/**
 * Generates a complete column fill with proper padding
 */
function generateColumnFill(
  originalValues: (string | number)[][],
  expectedRows: number,
  existingData: any[][]
): ValidationResult['suggestedFix'] {
  const columnValue = originalValues[0][0];
  const isHeader = hasHeaders(existingData);
  
  let fixedValues: (string | number)[][];
  
  if (isHeader && originalValues.length === 1) {
    // Add header + fill down for all data rows
    const headerValue = typeof columnValue === 'string' ? columnValue : 'New Column';
    fixedValues = [[headerValue]];
    
    // Fill remaining rows with appropriate values
    for (let i = 1; i < expectedRows; i++) {
      fixedValues.push([columnValue]);
    }
  } else {
    // Just fill to expected row count
    fixedValues = [];
    for (let i = 0; i < expectedRows; i++) {
      fixedValues.push([columnValue]);
    }
  }

  return {
    values: fixedValues,
    message: `Auto-completed column with ${expectedRows} rows` +
             `${isHeader ? ' (including header)' : ''}`
  };
}

/**
 * Enhanced schema for insertValues with validation
 */
export const insertValuesSchema = z.object({
  startCell: z.string().describe('Starting cell address like A1, B2, E5'),
  values: z.array(z.array(z.union([z.string(), z.number()])))
    .describe('2D array of values: single cell [["value"]], row [["val1", "val2"]], multiple rows [["Name", "Age"], ["John", 25]]')
}).refine((data) => {
  // Basic validation that can be done without context
  return data.values.length > 0 && data.values.every(row => Array.isArray(row));
}, {
  message: "Values must be a non-empty 2D array with consistent structure"
});

/**
 * Type-safe tool parameter validation
 */
export function validateToolParameters<T>(
  schema: z.ZodSchema<T>,
  params: unknown
): { success: true; data: T } | { success: false; error: string } {
  try {
    const result = schema.parse(params);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: error.issues.map(e => e.message).join(', ')
      };
    }
    return {
      success: false,
      error: 'Unknown validation error'
    };
  }
}