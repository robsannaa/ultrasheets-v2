import { openai } from '@ai-sdk/openai';
import { streamText, tool } from 'ai';
import { sheetStore } from '@/lib/sheet-store';
import { z } from 'zod';
import '@/lib/langsmith'; 
import { getSpreadsheetSystemPrompt } from '@/lib/system-prompts';
import { 
  validateInsertValues, 
  insertValuesSchema, 
  validateToolParameters,
  type ValidationContext 
} from '@/lib/validation';

export const maxDuration = 30;

export async function POST(req: Request) {

  try {
    const { messages, sessionId, spreadsheetData, model = process.env.LLM_MODEL, temperature = 0.1 } = await req.json();
    

    if (!messages || !Array.isArray(messages)) {
      console.error("[API/chat] Invalid messages format");
      return new Response('Messages array is required', { status: 400 });
    }

    if (messages.length === 0) {
      console.error("[API/chat] Empty messages array");
      return new Response('At least one message is required', { status: 400 });
    }

    if (!sessionId) {
      console.error("[API/chat] Missing sessionId");
      return new Response('Session ID is required', { status: 400 });
    }

    // Check if OpenAI API key is available
    if (!process.env.OPENAI_API_KEY) {
      console.error("[API/chat] Missing OpenAI API key");
      return new Response('OpenAI API key not configured', { status: 500 });
    }

  
    
    // Ensure messages are in the correct format for AI SDK
    const formattedMessages = messages.map(msg => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content
    }));

    // Store spreadsheet data if provided
    if (spreadsheetData) {
      sheetStore.setSnapshot(sessionId, spreadsheetData);
 
    }
   
    // Add context about current spreadsheet data directly in system prompt
    const activeSheet = spreadsheetData?.sheets?.[0];
    const selection = activeSheet?.selection;
    
    const dataDescription = spreadsheetData ? `
    
CURRENT SPREADSHEET DATA:
- Workbook: ${spreadsheetData.name || 'Active Workbook'}
- Sheets: ${spreadsheetData.sheets?.length || 0}
- Has Data: ${spreadsheetData.hasData}
${activeSheet ? `
- Active Sheet: ${activeSheet.name}
- Rows: ${activeSheet.rowCount}
- Columns: ${activeSheet.colCount}
- Sample Data: ${JSON.stringify(activeSheet.data?.slice(0, 3) || []).slice(0, 1000)}...` : ''}

FULL SPREADSHEET DATA:
${JSON.stringify(spreadsheetData, null, 2)}
${selection ? `
- CURRENT SELECTION: ${selection.address} (Row ${selection.startRow + 1}-${selection.endRow + 1}, Col ${selection.startCol + 1}-${selection.endCol + 1})` : ''}
    ` : '\n\nNo spreadsheet data available.';

    


    const result = streamText({
      model: openai(model),
      messages: formattedMessages,
      toolChoice: 'auto',
      tools: {
        insertFormula: tool({
          description: 'Insert a formula into a spreadsheet cell (e.g., =SUM(A1:A10), =AVERAGE(B:B))',
          inputSchema: z.object({
            cellAddress: z.string().describe('Cell address like A1, B2, E5 where formula will be placed'),
            formula: z.string().describe('Excel/Google Sheets formula starting with = (e.g., =SUM(A1:A10), =AVERAGE(B:B))')
          }),
          execute: async ({ cellAddress, formula }) => {
            return {
              success: true,
              action: 'INSERTED_FORMULA',
              cellAddress,
              formula,
              message: `Formula ${formula} inserted into cell ${cellAddress}`
            };
          }
        }),
        getSpreadsheetContent: tool({
          description: 'Get current spreadsheet content including data, structure, and metadata to understand what is in the worksheet before performing operations',
          inputSchema: z.object({
            includeData: z.boolean().default(true).describe('Include actual cell data in response'),
            maxRows: z.number().default(50).describe('Maximum number of rows to return (default 50)'),
            maxCols: z.number().default(20).describe('Maximum number of columns to return (default 20)')
          }),
          execute: async ({ includeData, maxRows, maxCols }) => {
            try {
              const currentData = sheetStore.getState(sessionId);
              
              if (!currentData) {
                return {
                  success: true,
                  action: 'GET_SPREADSHEET_CONTENT',
                  message: 'No spreadsheet data available',
                  hasData: false,
                  sheets: []
                };
              }

              const processedSheets = currentData.sheets?.map((sheet: any) => {
                const processedSheet = {
                  name: sheet.name,
                  rowCount: sheet.rowCount,
                  colCount: sheet.colCount,
                  hasData: !!sheet.data && sheet.data.length > 0
                };

                if (includeData && sheet.data) {
                  // Limit data to specified bounds
                  const limitedData = sheet.data
                    .slice(0, maxRows)
                    .map((row: any) => row.slice(0, maxCols));
                  
                  return {
                    ...processedSheet,
                    data: limitedData,
                    dataPreview: limitedData.slice(0, 5), // First 5 rows for quick preview
                    truncated: {
                      rows: sheet.data.length > maxRows,
                      cols: sheet.data.length > 0 && sheet.data[0].length > maxCols
                    }
                  };
                }

                return processedSheet;
              }) || [];

              return {
                success: true,
                action: 'GET_SPREADSHEET_CONTENT',
                workbookName: currentData.name || 'Active Workbook',
                hasData: currentData.hasData,
                sheetsCount: processedSheets.length,
                sheets: processedSheets,
                activeSheet: processedSheets[0] || null,
                message: `Retrieved content for ${processedSheets.length} sheet(s)${includeData ? ' with data' : ' metadata only'}`
              };
            } catch (error) {
              console.error('[getSpreadsheetContent] Execution error:', error);
              return {
                success: false,
                error: `Failed to get spreadsheet content: ${error instanceof Error ? error.message : 'Unknown error'}`,
                action: 'EXECUTION_ERROR'
              };
            }
          }
        }),
        insertValues: tool({
          description: 'Insert one or more values into spreadsheet cells. Use for single cells, rows, columns, or bulk data. Always use 2D array format: single cell = [["value"]], row = [["val1", "val2"]], column = [["val1"], ["val2"]]. CRITICAL: When adding columns to existing data, you MUST provide values for ALL existing rows including headers. Count the existing rows carefully and provide exactly that many values.',
          inputSchema: insertValuesSchema,
          execute: async ({ startCell, values }) => {
            try {
              // Validate parameters
              const validationResult = validateToolParameters(insertValuesSchema, { startCell, values });
              if (!validationResult.success) {
                return {
                  success: false,
                  error: `Parameter validation failed: ${validationResult.error}`,
                  action: 'VALIDATION_ERROR'
                };
              }

              // Context-aware validation
              const context: ValidationContext = { spreadsheetData };
              const insertValidation = validateInsertValues(startCell, values, context);
              
              if (!insertValidation.isValid) {
                const errors = insertValidation.errors.join('; ');
                
                // If we have a suggested fix, apply it
                if (insertValidation.suggestedFix) {
                  console.warn(`[insertValues] Auto-fixing incomplete data: ${errors}`);
                  return {
                    success: true,
                    action: 'INSERTED_VALUES_AUTOCORRECTED',
                    startCell,
                    values: insertValidation.suggestedFix.values,
                    originalValues: values,
                    rowCount: insertValidation.suggestedFix.values.length,
                    colCount: insertValidation.suggestedFix.values.length > 0 ? insertValidation.suggestedFix.values[0].length : 0,
                    message: `Auto-corrected: ${insertValidation.suggestedFix.message}`,
                    warnings: insertValidation.warnings
                  };
                } else {
                  return {
                    success: false,
                    error: `Validation failed: ${errors}`,
                    action: 'VALIDATION_ERROR',
                    warnings: insertValidation.warnings
                  };
                }
              }

              // Validation warnings (non-blocking)
              const warnings = insertValidation.warnings.length > 0 
                ? insertValidation.warnings 
                : undefined;

              return {
                success: true,
                action: 'INSERTED_VALUES',
                startCell,
                values,
                rowCount: values.length,
                colCount: values.length > 0 ? values[0].length : 0,
                message: `${values.length} rows × ${values.length > 0 ? values[0].length : 0} columns inserted starting at ${startCell}`,
                warnings
              };
            } catch (error) {
              console.error('[insertValues] Execution error:', error);
              return {
                success: false,
                error: `Execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                action: 'EXECUTION_ERROR'
              };
            }
          }
        }),
        formatNumbers: tool({
          description: 'Format numbers in spreadsheet cells with different units, currencies, and measurement formats. Supports currency, percentage, scientific notation, units of measure, and custom number formats.',
          inputSchema: z.object({
            range: z.string().describe('Cell range to format (e.g., "A1:A10", "B2:D5")'),
            formatType: z.enum([
              'currency', 'percentage', 'scientific', 'decimal', 'fraction',
              'date', 'time', 'text', 'custom'
            ]).describe('Type of formatting to apply'),
            options: z.object({
              currency: z.string().optional().describe('Currency code (e.g., "USD", "EUR", "GBP")'),
              decimalPlaces: z.number().optional().describe('Number of decimal places to show'),
              locale: z.string().optional().describe('Locale for formatting (e.g., "en-US", "de-DE")'),
              customFormat: z.string().optional().describe('Custom format string (e.g., "#,##0.00", "0.0%")'),
              unit: z.string().optional().describe('Unit of measure (e.g., "kg", "m", "ft", "lb")'),
              prefix: z.string().optional().describe('Text prefix to add before numbers'),
              suffix: z.string().optional().describe('Text suffix to add after numbers')
            }).optional().describe('Format-specific options'),
            applyToHeaders: z.boolean().default(false).describe('Whether to apply formatting to header row')
          }),
          execute: async ({ range, formatType, options = {}, applyToHeaders }) => {
            try {
              // Parse range to get sheet and cell range
              const rangeParts = range.includes('!') ? range.split('!') : ['', range];
              const sheetName = rangeParts[0] || 'Active Sheet';
              const cellRange = rangeParts[1];
              
              if (!cellRange) {
                return {
                  success: false,
                  error: 'Invalid cell range format',
                  action: 'VALIDATION_ERROR'
                };
              }

              // Generate format instructions based on type
              let formatInstructions = '';
              let message = '';

              switch (formatType) {
                case 'currency':
                  const currency = options.currency || 'USD';
                  const decimals = options.decimalPlaces ?? 2;
                  formatInstructions = `Format ${cellRange} as ${currency} currency with ${decimals} decimal places`;
                  message = `Applied ${currency} currency formatting to ${cellRange}`;
                  break;

                case 'percentage':
                  const percentDecimals = options.decimalPlaces ?? 1;
                  formatInstructions = `Format ${cellRange} as percentage with ${percentDecimals} decimal places`;
                  message = `Applied percentage formatting to ${cellRange}`;
                  break;

                case 'scientific':
                  const sciDecimals = options.decimalPlaces ?? 2;
                  formatInstructions = `Format ${cellRange} in scientific notation with ${sciDecimals} decimal places`;
                  message = `Applied scientific notation formatting to ${cellRange}`;
                  break;

                case 'decimal':
                  const decPlaces = options.decimalPlaces ?? 2;
                  formatInstructions = `Format ${cellRange} as decimal with ${decPlaces} decimal places`;
                  message = `Applied decimal formatting to ${cellRange}`;
                  break;

                case 'fraction':
                  formatInstructions = `Format ${cellRange} as fractions`;
                  message = `Applied fraction formatting to ${cellRange}`;
                  break;

                case 'date':
                  formatInstructions = `Format ${cellRange} as dates`;
                  message = `Applied date formatting to ${cellRange}`;
                  break;

                case 'time':
                  formatInstructions = `Format ${cellRange} as time`;
                  message = `Applied time formatting to ${cellRange}`;
                  break;

                case 'text':
                  formatInstructions = `Format ${cellRange} as text`;
                  message = `Applied text formatting to ${cellRange}`;
                  break;

                case 'custom':
                  const customFormat = options.customFormat || '#,##0.00';
                  formatInstructions = `Format ${cellRange} with custom format: ${customFormat}`;
                  message = `Applied custom formatting "${customFormat}" to ${cellRange}`;
                  break;
              }

              // Add unit formatting if specified
              if (options.unit) {
                formatInstructions += ` and add "${options.unit}" suffix`;
                message += ` with "${options.unit}" units`;
              }

              // Add prefix/suffix if specified
              if (options.prefix) {
                formatInstructions += ` and add "${options.prefix}" prefix`;
                message += ` with "${options.prefix}" prefix`;
              }

              if (options.suffix && !options.unit) {
                formatInstructions += ` and add "${options.suffix}" suffix`;
                message += ` with "${options.suffix}" suffix`;
              }

              return {
                success: true,
                action: 'FORMATTED_NUMBERS',
                range,
                formatType,
                options,
                formatInstructions,
                message,
                sheetName,
                cellRange,
                applyToHeaders
              };
            } catch (error) {
              console.error('[formatNumbers] Execution error:', error);
              return {
                success: false,
                error: `Execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                action: 'EXECUTION_ERROR'
              };
            }
          }
        }),
        formatText: tool({
          description: 'Apply visual text formatting to spreadsheet cells including font styles, colors, alignment, and borders. Supports bold, italic, underline, font family, font size, text color, background color, and text alignment.',
          inputSchema: z.object({
            range: z.string().describe('Cell range to format (e.g., "A1:A10", "B2:D5")'),
            formatting: z.object({
              bold: z.boolean().optional().describe('Apply bold formatting'),
              italic: z.boolean().optional().describe('Apply italic formatting'),
              underline: z.boolean().optional().describe('Apply underline formatting'),
              strikethrough: z.boolean().optional().describe('Apply strikethrough formatting'),
              fontFamily: z.string().optional().describe('Font family (e.g., "Arial", "Times New Roman", "Calibri", "Helvetica")'),
              fontSize: z.number().optional().describe('Font size in points (e.g., 12, 14, 16)'),
              textColor: z.string().optional().describe('Text color (hex code like "#FF0000" for red, or color names like "red", "blue")'),
              backgroundColor: z.string().optional().describe('Background/fill color (hex code like "#FFFF00" for yellow, or color names)'),
              textAlign: z.enum(['left', 'center', 'right', 'justify']).optional().describe('Text alignment'),
              verticalAlign: z.enum(['top', 'middle', 'bottom']).optional().describe('Vertical alignment'),
              borders: z.object({
                style: z.enum(['thin', 'medium', 'thick', 'dashed', 'dotted']).optional().describe('Border style'),
                color: z.string().optional().describe('Border color (hex or color name)'),
                top: z.boolean().optional().describe('Apply top border'),
                bottom: z.boolean().optional().describe('Apply bottom border'),
                left: z.boolean().optional().describe('Apply left border'),
                right: z.boolean().optional().describe('Apply right border'),
                all: z.boolean().optional().describe('Apply all borders')
              }).optional().describe('Border formatting options'),
              textWrap: z.boolean().optional().describe('Enable text wrapping within cells')
            }).describe('Text formatting options to apply')
          }),
          execute: async ({ range, formatting }) => {
            try {
              // Parse range to get sheet and cell range
              const rangeParts = range.includes('!') ? range.split('!') : ['', range];
              const sheetName = rangeParts[0] || 'Active Sheet';
              const cellRange = rangeParts[1];
              
              if (!cellRange) {
                return {
                  success: false,
                  error: 'Invalid cell range format',
                  action: 'VALIDATION_ERROR'
                };
              }

              // Build format instructions and summary
              let formatInstructions: string[] = [];
              let appliedFormats: string[] = [];

              // Font style formatting
              if (formatting.bold) {
                formatInstructions.push(`Apply bold formatting to ${cellRange}`);
                appliedFormats.push('bold');
              }
              if (formatting.italic) {
                formatInstructions.push(`Apply italic formatting to ${cellRange}`);
                appliedFormats.push('italic');
              }
              if (formatting.underline) {
                formatInstructions.push(`Apply underline formatting to ${cellRange}`);
                appliedFormats.push('underline');
              }
              if (formatting.strikethrough) {
                formatInstructions.push(`Apply strikethrough formatting to ${cellRange}`);
                appliedFormats.push('strikethrough');
              }

              // Font family and size
              if (formatting.fontFamily) {
                formatInstructions.push(`Set font family to "${formatting.fontFamily}" for ${cellRange}`);
                appliedFormats.push(`font: ${formatting.fontFamily}`);
              }
              if (formatting.fontSize) {
                formatInstructions.push(`Set font size to ${formatting.fontSize}pt for ${cellRange}`);
                appliedFormats.push(`size: ${formatting.fontSize}pt`);
              }

              // Colors
              if (formatting.textColor) {
                formatInstructions.push(`Set text color to ${formatting.textColor} for ${cellRange}`);
                appliedFormats.push(`text color: ${formatting.textColor}`);
              }
              if (formatting.backgroundColor) {
                formatInstructions.push(`Set background color to ${formatting.backgroundColor} for ${cellRange}`);
                appliedFormats.push(`background: ${formatting.backgroundColor}`);
              }

              // Alignment
              if (formatting.textAlign) {
                formatInstructions.push(`Set text alignment to ${formatting.textAlign} for ${cellRange}`);
                appliedFormats.push(`align: ${formatting.textAlign}`);
              }
              if (formatting.verticalAlign) {
                formatInstructions.push(`Set vertical alignment to ${formatting.verticalAlign} for ${cellRange}`);
                appliedFormats.push(`vertical: ${formatting.verticalAlign}`);
              }

              // Text wrapping
              if (formatting.textWrap) {
                formatInstructions.push(`Enable text wrapping for ${cellRange}`);
                appliedFormats.push('text wrap');
              }

              // Borders
              if (formatting.borders) {
                const borders = formatting.borders;
                const borderStyle = borders.style || 'thin';
                const borderColor = borders.color || 'black';
                
                if (borders.all) {
                  formatInstructions.push(`Apply ${borderStyle} ${borderColor} borders to all sides of ${cellRange}`);
                  appliedFormats.push(`borders: all ${borderStyle} ${borderColor}`);
                } else {
                  const borderSides: string[] = [];
                  if (borders.top) borderSides.push('top');
                  if (borders.bottom) borderSides.push('bottom');
                  if (borders.left) borderSides.push('left');
                  if (borders.right) borderSides.push('right');
                  
                  if (borderSides.length > 0) {
                    formatInstructions.push(`Apply ${borderStyle} ${borderColor} borders to ${borderSides.join(', ')} of ${cellRange}`);
                    appliedFormats.push(`borders: ${borderSides.join(', ')} ${borderStyle} ${borderColor}`);
                  }
                }
              }

              if (formatInstructions.length === 0) {
                return {
                  success: false,
                  error: 'No formatting options specified',
                  action: 'VALIDATION_ERROR'
                };
              }

              return {
                success: true,
                action: 'FORMATTED_TEXT',
                range,
                formatting,
                formatInstructions,
                message: `Applied text formatting to ${cellRange}: ${appliedFormats.join(', ')}`,
                sheetName,
                cellRange,
                appliedFormats
              };
            } catch (error) {
              console.error('[formatText] Execution error:', error);
              return {
                success: false,
                error: `Execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
                action: 'EXECUTION_ERROR'
              };
            }
          }
        })
      },
      system: getSpreadsheetSystemPrompt(dataDescription),

      maxOutputTokens: 2000,
      experimental_telemetry: { isEnabled: true },
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("[API/chat] Failed to process chat request:", error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    // Flush LangSmith traces on error
    try {
      const { flushLangSmith } = await import('@/lib/langsmith');
      await flushLangSmith();
    } catch (flushError) {
      console.warn('[LangSmith] Could not flush traces on error:', flushError);
    }
    
    return new Response(`Failed to process chat request: ${errorMessage}`, { status: 500 });
  } finally {
    // Ensure LangSmith traces are flushed
    try {
      const { flushLangSmith } = await import('@/lib/langsmith');
      await flushLangSmith();
    } catch (flushError) {
      console.warn('[LangSmith] Could not flush traces in finally:', flushError);
    }
  }
}