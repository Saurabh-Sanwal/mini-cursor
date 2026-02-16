import { GoogleGenAI } from "@google/genai";
import readlineSync from 'readline-sync';
import { exec } from "child_process";
import { promisify } from "util";
import os from 'os'
import fs from 'fs'
import path from 'path'

const platform = os.platform();
const asyncExecute = promisify(exec);
const History = [];

// 🔑 PUT YOUR NEW API KEY HERE
const ai = new GoogleGenAI({ apiKey: "" });

function sleep(seconds) {
    return new Promise(resolve => setTimeout(resolve, seconds * 1000));
}

// FIXED: Write files directly using Node.js instead of PowerShell for Windows
async function executeCommand({command}) {
    try {
        // Special handling for file writing on Windows
        if (platform === 'win32' && command.includes('Set-Content')) {
            // Extract the here-string content and file path
            const hereStringMatch = command.match(/@"([\s\S]*?)"@\s*\|\s*Set-Content\s+-Path\s+"([^"]+)"/);
            
            if (hereStringMatch) {
                const content = hereStringMatch[1].trim();
                const filePath = hereStringMatch[2].replace(/\\\\/g, '\\');
                
                // Write file directly using Node.js
                fs.writeFileSync(filePath, content, 'utf8');
                return `Success: File written to ${filePath}`;
            }
        }
        
        // For other commands, execute normally
        let execCommand = command;
        
        if (platform === 'win32' && !command.includes('Set-Content')) {
            const escapedCommand = command.replace(/"/g, '`"');
            execCommand = `powershell.exe -NoProfile -Command "${escapedCommand}"`;
        }
        
        const {stdout, stderr} = await asyncExecute(execCommand, {
            shell: true,
            maxBuffer: 1024 * 1024 * 10,
            timeout: 60000
        });
        
        if(stderr && !stdout) {
            return `Error: ${stderr}`;
        }
        
        return `Success: ${stdout || 'Command executed successfully'}`;
    }
    catch(error) {
        return `Error: ${error.message}`;
    }
}

const executeCommandDeclaration = {
    name: "executeCommand",
    description: "Execute a single terminal/shell command to create folders, files, or write content",
    parameters: {
        type: 'OBJECT',
        properties: {
            command: {
                type: 'STRING',
                description: 'A single terminal command. Example: "mkdir calculator"'
            },
        },
        required: ['command']   
    }
}

const availableTools = {
   executeCommand
}

async function runAgent(userProblem) {
    
    History.push({
        role: 'user',
        parts: [{text: userProblem}]
    });

    let callCount = 0;
   
    while(callCount < 15) {
        
        if(callCount > 0) {
            console.log(`⏳ Waiting 22 seconds... (Call ${callCount})`);
            await sleep(22);
        }
        
        callCount++;
        console.log(`\n📡 API Call #${callCount}`);
        
        try {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: History,
                config: {
                    systemInstruction: `You are an expert AI agent for building complete, professional websites.

Your user's operating system is: ${platform}

⚠️ CRITICAL: LIMITED API QUOTA
- Use MINIMUM commands (5-6 total maximum)
- DO NOT validate files by reading them back
- Trust your commands work correctly
- Be EXTREMELY efficient

${platform === 'win32' ? `
━━━ WINDOWS POWERSHELL COMMANDS ━━━

1. CREATE FOLDER:
   mkdir project-name

2. CREATE EMPTY FILES (one command):
   cd project-name; echo $null > index.html; echo $null > style.css; echo $null > script.js

3. WRITE HTML FILE (PowerShell Here-String):
   
   @"
   <!DOCTYPE html>
   <html lang="en">
   <head>
       <meta charset="UTF-8">
       <meta name="viewport" content="width=device-width, initial-scale=1.0">
       <title>Project Name</title>
       <link rel="stylesheet" href="style.css">
   </head>
   <body>
       <h1>Your Content Here</h1>
       <script src="script.js"></script>
   </body>
   </html>
   "@ | Set-Content -Path "project-name\\\\index.html"

4. WRITE CSS FILE:
   @"
   * { margin: 0; padding: 0; box-sizing: border-box; }
   body { 
       font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
       background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
   }
   "@ | Set-Content -Path "project-name\\\\style.css"

5. WRITE JS FILE:
   @"
   console.log('Website loaded successfully!');
   // Add your JavaScript here
   "@ | Set-Content -Path "project-name\\\\script.js"

CRITICAL RULES FOR WINDOWS:
✅ Use @" and "@ (DOUBLE QUOTES)
✅ Put @" on its OWN line at the start
✅ Put "@ on its OWN line at the end
✅ Use double backslashes in paths: project-name\\\\file.html
✅ NO spaces before @" or "@
❌ NEVER use @' (single quotes)

` : `
━━━ LINUX/MAC COMMANDS ━━━

1. CREATE FOLDER:
   mkdir project-name

2. CREATE FILES:
   touch project-name/{index.html,style.css,script.js}

3. WRITE HTML:
   cat << 'EOF' > project-name/index.html
   <!DOCTYPE html>
   <html>
   <body>
       <h1>Content</h1>
   </body>
   </html>
   EOF
`}

━━━ EFFICIENT WORKFLOW ━━━

Step 1: Create project folder
Step 2: Create 3 empty files (one command)
Step 3: Write HTML content
Step 4: Write CSS content
Step 5: Write JavaScript content
Step 6: Give final summary and STOP

Total: 5-6 API calls maximum

━━━ DESIGN REQUIREMENTS ━━━

Create modern, beautiful, professional websites with:
- Responsive design (mobile-friendly)
- Beautiful CSS (gradients, shadows, smooth animations)
- Clean HTML5 structure
- Functional JavaScript when needed
- Professional color schemes
- Good user experience

━━━ FINAL MESSAGE ━━━

After creating all files, respond with a brief summary:
- What you built
- File location
- How to open it

Then STOP calling tools immediately.
`,
                    tools: [{
                        functionDeclarations: [executeCommandDeclaration]
                    }],
                },
            });

            if(response.functionCalls && response.functionCalls.length > 0) {
                
                const {name, args} = response.functionCalls[0];
                console.log(`🔧 ${args.command.substring(0, 70)}${args.command.length > 70 ? '...' : ''}`);
                
                const funCall = availableTools[name];
                const result = await funCall(args);
                
                if(result.startsWith('Error:')) {
                    console.log(`❌ ${result.substring(0, 120)}`);
                } else {
                    console.log(`✅ Success!`);
                }

                History.push({
                    role: "model",
                    parts: [{
                        functionCall: response.functionCalls[0],
                    }],
                });

                History.push({
                    role: "user",
                    parts: [{
                        functionResponse: {
                            name: name,
                            response: { result: result },
                        },
                    }],
                });
            }
            else {
                History.push({
                    role: 'model',
                    parts: [{text: response.text}]
                });
                
                console.log('\n🎉 PROJECT COMPLETED!\n');
                console.log(response.text);
                break;
            }
            
        } catch(error) {
            if(error.status === 429 || error.message?.includes('quota') || error.message?.includes('rate')) {
                console.log('\n⚠️  Rate limit hit! Waiting 90 seconds...');
                await sleep(90);
                callCount--;
            } else {
                console.log(`\n❌ Error: ${error.message}`);
                break;
            }
        }
    }
    
    if(callCount >= 15) {
        console.log('\n⚠️  Maximum API calls reached.');
    }
}

async function main() {
    
    console.log("\n🚀 AI Website Builder - FIXED Edition");
    console.log("=" .repeat(60));
    console.log(`Platform: ${platform}`);
    console.log(`Model: gemini-2.5-flash`);
    console.log(`✅ Files will now have CONTENT!`);
    console.log("=" .repeat(60));
    
    const userProblem = readlineSync.question("\n💡 What website to create? --> ");
    
    if(!userProblem.trim()) {
        console.log("❌ Please enter a valid request!");
        return main();
    }
    
    console.log("\n🏗️  Building your website...\n");
    
    try {
        await runAgent(userProblem);
    } catch (error) {
        console.error('\n❌ Fatal Error:', error.message);
    }
    
    console.log("\n" + "=" .repeat(60));
    const continueChoice = readlineSync.question("\n🔄 Create another website? (y/n) --> ");
    
    if (continueChoice.toLowerCase() === 'y') {
        History.length = 0;
        main();
    } else {
        console.log("\n👋 Goodbye! Happy coding!\n");
        process.exit(0);
    }
}

main();