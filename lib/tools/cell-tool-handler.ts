/**
 * Client-side handler for AI tool calls to manipulate spreadsheet cells
 * Receives tool execution results from streaming and applies them to Univer
 */

interface ToolExecutionResult {
  success: boolean;
  message: string;
  cellAddress?: string;
  formula?: string;
  value?: string | number;
  range?: string;
  startCell?: string;
  values?: (string | number)[][];
  rowCount?: number;
  colCount?: number;
}

/**
 * Handle tool execution results by applying changes to the Univer spreadsheet
 */
export function handleToolExecution(toolName: string, result: ToolExecutionResult): void {
  try {
    const univerAPI = (window as any).__univer;
    
    if (!univerAPI) {
      console.error('[CellToolHandler] Univer API not available');
      return;
    }

    const activeWorkbook = univerAPI.getActiveWorkbook();
    if (!activeWorkbook) {
      console.error('[CellToolHandler] No active workbook');
      return;
    }

    const activeSheet = activeWorkbook.getActiveSheet();
    if (!activeSheet) {
      console.error('[CellToolHandler] No active sheet');
      return;
    }


    switch (toolName) {
      case 'insertValue':
        if (result.cellAddress && result.value !== undefined) {
          const range = activeSheet.getRange(result.cellAddress);
          range.setValue(result.value);
          console.log(`[CellToolHandler] Value ${result.value} inserted into ${result.cellAddress}`);
        }
        break;

      case 'insertFormula':
        if (result.cellAddress && result.formula) {
          const range = activeSheet.getRange(result.cellAddress);
          // Ensure formula starts with =
          const formula = result.formula.startsWith('=') ? result.formula : `=${result.formula}`;
          range.setFormula(formula);
          console.log(`[CellToolHandler] Formula ${formula} inserted into ${result.cellAddress}`);
        }
        break;

      case 'getSpreadsheetContent':
        // Read-only operation, just log the result
        if (result.success) {
          console.log(`[CellToolHandler] Retrieved spreadsheet content: ${result.message}`);
          const sheetsData = (result as any).sheets;
          const activeSheet = (result as any).activeSheet;
          if (sheetsData && sheetsData.length > 0) {
            console.log(`[CellToolHandler] Active sheet: ${activeSheet?.name} (${activeSheet?.rowCount}x${activeSheet?.colCount})`);
          }
        } else {
          console.warn(`[CellToolHandler] Failed to get spreadsheet content: ${(result as any).error}`);
        }
        break;

      case 'insertValues':
        if (result.startCell && result.values && Array.isArray(result.values)) {
          try {
            // Parse start cell to get row/column indices
            const match = result.startCell.match(/^([A-Z]+)(\d+)$/);
            if (!match) {
              console.error(`[CellToolHandler] Invalid start cell format: ${result.startCell}`);
              break;
            }
            
            const colLetter = match[1];
            const rowNumber = parseInt(match[2]);
            
            // Convert column letter to index (A=0, B=1, etc.)
            let colIndex = 0;
            for (let i = 0; i < colLetter.length; i++) {
              colIndex = colIndex * 26 + (colLetter.charCodeAt(i) - 65 + 1);
            }
            colIndex -= 1; // Convert to 0-based index
            
            const startRow = rowNumber - 1; // Convert to 0-based index
            
            // Insert values row by row
            for (let rowOffset = 0; rowOffset < result.values.length; rowOffset++) {
              const row = result.values[rowOffset];
              if (Array.isArray(row)) {
                for (let colOffset = 0; colOffset < row.length; colOffset++) {
                  const value = row[colOffset];
                  const targetRow = startRow + rowOffset;
                  const targetCol = colIndex + colOffset;
                  
                  // Convert back to A1 notation for range
                  const targetColLetter = indexToColLetter(targetCol);
                  const targetCell = `${targetColLetter}${targetRow + 1}`;
                  
                  try {
                    const cellRange = activeSheet.getRange(targetCell);
                    cellRange.setValue(value);
                  } catch (cellError) {
                    console.warn(`[CellToolHandler] Error setting value at ${targetCell}:`, cellError);
                  }
                }
              }
            }
            
            console.log(`[CellToolHandler] ${result.rowCount} rows × ${result.colCount} columns inserted starting at ${result.startCell}`);
          } catch (error) {
            console.error(`[CellToolHandler] Error inserting bulk values:`, error);
          }
        }
        break;

      case 'formatNumbers':
        if (result.range && result.formatType) {
          try {
            // Parse range to get start and end cells
            const rangeMatch = result.range.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
            if (!rangeMatch) {
              console.error(`[CellToolHandler] Invalid range format: ${result.range}`);
              break;
            }
            
            const startCol = rangeMatch[1];
            const startRow = parseInt(rangeMatch[2]);
            const endCol = rangeMatch[3];
            const endRow = parseInt(rangeMatch[4]);
            
            // Convert column letters to indices
            const startColIndex = colLetterToIndex(startCol);
            const endColIndex = colLetterToIndex(endCol);
            
            // Apply formatting to each cell in the range
            for (let row = startRow; row <= endRow; row++) {
              for (let col = startColIndex; col <= endColIndex; col++) {
                const cellAddress = `${indexToColLetter(col)}${row}`;
                try {
                  const cellRange = activeSheet.getRange(cellAddress);
                  
                  // Apply number formatting based on type
                  switch (result.formatType) {
                    case 'currency':
                      const currency = result.options?.currency || 'USD';
                      const decimals = result.options?.decimalPlaces ?? 2;
                      cellRange.setNumberFormat(`"${currency}"#,##0.${'0'.repeat(decimals)}`);
                      break;
                      
                    case 'percentage':
                      const percentDecimals = result.options?.decimalPlaces ?? 1;
                      cellRange.setNumberFormat(`0.${'0'.repeat(percentDecimals)}%`);
                      break;
                      
                    case 'scientific':
                      const sciDecimals = result.options?.decimalPlaces ?? 2;
                      cellRange.setNumberFormat(`0.${'0'.repeat(sciDecimals)}E+00`);
                      break;
                      
                    case 'decimal':
                      const decPlaces = result.options?.decimalPlaces ?? 2;
                      cellRange.setNumberFormat(`#,##0.${'0'.repeat(decPlaces)}`);
                      break;
                      
                    case 'fraction':
                      cellRange.setNumberFormat('# ?/?');
                      break;
                      
                    case 'date':
                      cellRange.setNumberFormat('m/d/yyyy');
                      break;
                      
                    case 'time':
                      cellRange.setNumberFormat('h:mm:ss');
                      break;
                      
                    case 'text':
                      cellRange.setNumberFormat('@');
                      break;
                      
                    case 'custom':
                      const customFormat = result.options?.customFormat || '#,##0.00';
                      cellRange.setNumberFormat(customFormat);
                      break;
                  }
                  
                  // Add unit suffix if specified
                  if (result.options?.unit) {
                    const currentValue = cellRange.getValue();
                    if (currentValue !== null && currentValue !== undefined) {
                      cellRange.setValue(`${currentValue} ${result.options.unit}`);
                    }
                  }
                  
                  // Add prefix/suffix if specified
                  if (result.options?.prefix || result.options?.suffix) {
                    const currentValue = cellRange.getValue();
                    if (currentValue !== null && currentValue !== undefined) {
                      const prefix = result.options?.prefix || '';
                      const suffix = result.options?.suffix || '';
                      cellRange.setValue(`${prefix}${currentValue}${suffix}`);
                    }
                  }
                  
                } catch (cellError) {
                  console.warn(`[CellToolHandler] Error formatting cell ${cellAddress}:`, cellError);
                }
              }
            }
            
            console.log(`[CellToolHandler] Applied ${result.formatType} formatting to range ${result.range}`);
          } catch (error) {
            console.error(`[CellToolHandler] Error formatting numbers:`, error);
          }
        }
        break;

      case 'formatText':
        if (result.range && result.formatting) {
          try {
            // Parse range to get start and end cells
            let rangeMatch = result.range.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
            let isSingleCell = false;
            
            // Check if it's a single cell format (e.g., "A1")
            if (!rangeMatch) {
              const singleCellMatch = result.range.match(/^([A-Z]+)(\d+)$/);
              if (singleCellMatch) {
                isSingleCell = true;
                rangeMatch = [
                  result.range,
                  singleCellMatch[1], singleCellMatch[2],
                  singleCellMatch[1], singleCellMatch[2]
                ];
              } else {
                console.error(`[CellToolHandler] Invalid range format: ${result.range}`);
                break;
              }
            }
            
            const startCol = rangeMatch[1];
            const startRow = parseInt(rangeMatch[2]);
            const endCol = rangeMatch[3];
            const endRow = parseInt(rangeMatch[4]);
            
            // Convert column letters to indices
            const startColIndex = colLetterToIndex(startCol);
            const endColIndex = colLetterToIndex(endCol);
            
            // Apply text formatting to each cell in the range
            for (let row = startRow; row <= endRow; row++) {
              for (let col = startColIndex; col <= endColIndex; col++) {
                const cellAddress = `${indexToColLetter(col)}${row}`;
                try {
                  const cellRange = activeSheet.getRange(cellAddress);
                  
                  // Font style formatting
                  if (result.formatting.bold) {
                    cellRange.setFontWeight('bold');
                  }
                  if (result.formatting.italic) {
                    cellRange.setFontStyle('italic');
                  }
                  if (result.formatting.underline) {
                    cellRange.setFontUnderline('single');
                  }
                  if (result.formatting.strikethrough) {
                    cellRange.setFontStrikethrough(true);
                  }
                  
                  // Font family and size
                  if (result.formatting.fontFamily) {
                    cellRange.setFontFamily(result.formatting.fontFamily);
                  }
                  if (result.formatting.fontSize) {
                    cellRange.setFontSize(result.formatting.fontSize);
                  }
                  
                  // Colors
                  if (result.formatting.textColor) {
                    cellRange.setFontColor(result.formatting.textColor);
                  }
                  if (result.formatting.backgroundColor) {
                    cellRange.setBackground(result.formatting.backgroundColor);
                  }
                  
                  // Text alignment
                  if (result.formatting.textAlign) {
                    cellRange.setHorizontalAlignment(result.formatting.textAlign);
                  }
                  if (result.formatting.verticalAlign) {
                    cellRange.setVerticalAlignment(result.formatting.verticalAlign);
                  }
                  
                  // Text wrapping
                  if (result.formatting.textWrap) {
                    cellRange.setWrapStrategy('wrap');
                  }
                  
                  // Borders
                  if (result.formatting.borders) {
                    const borders = result.formatting.borders;
                    const borderStyle = borders.style || 'thin';
                    const borderColor = borders.color || 'black';
                    
                    if (borders.all) {
                      cellRange.setBorder(borderStyle, borderColor, borderColor, borderColor, borderColor);
                    } else {
                      // Apply individual borders
                      const top = borders.top ? borderStyle : null;
                      const bottom = borders.bottom ? borderStyle : null;
                      const left = borders.left ? borderStyle : null;
                      const right = borders.right ? borderStyle : null;
                      
                      if (top || bottom || left || right) {
                        cellRange.setBorder(top, bottom, left, right, borderColor);
                      }
                    }
                  }
                  
                } catch (cellError) {
                  console.warn(`[CellToolHandler] Error formatting cell ${cellAddress}:`, cellError);
                }
              }
            }
            
            const appliedFormats = result.appliedFormats?.join(', ') || 'text formatting';
            console.log(`[CellToolHandler] Applied ${appliedFormats} to range ${result.range}`);
          } catch (error) {
            console.error(`[CellToolHandler] Error formatting text:`, error);
          }
        }
        break;

      default:
        console.warn(`[CellToolHandler] Unknown tool: ${toolName}`);
    }
  } catch (error) {
    console.error(`[CellToolHandler] Error executing tool ${toolName}:`, error);
  }
}

/**
 * Convert column index to letter (0=A, 1=B, 25=Z, 26=AA, etc.)
 */
function indexToColLetter(index: number): string {
  let result = '';
  while (index >= 0) {
    result = String.fromCharCode(65 + (index % 26)) + result;
    index = Math.floor(index / 26) - 1;
  }
  return result;
}

/**
 * Convert column letter to index (A=0, B=1, Z=25, AA=26, etc.)
 */
function colLetterToIndex(letter: string): number {
  let result = 0;
  for (let i = 0; i < letter.length; i++) {
    result = result * 26 + (letter.charCodeAt(i) - 65 + 1);
  }
  return result - 1;
}

// Make handler available globally
if (typeof window !== 'undefined') {
  (window as any).__handleToolExecution = handleToolExecution;
}