import OpenAI from "openai";
import fs from "fs";
import { exec } from "child_process";
async function main() {
  const [, , flag, prompt] = process.argv;
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }
  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  const messages:OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt }
  ];

  while (true) {
    const response = await client.chat.completions.create({
    model: "anthropic/claude-haiku-4.5",
    messages:messages,
    tools: [
      {
        type: "function",
        function: {
          name: "Read",
          description: "Read and return the contents of a file",
          parameters: {
            type: "object",
            properties: {
              file_path: {
                type: "string",
                description: "The path to the file to read",
              },
            },
            required: ["file_path"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "Write",
          description: "Write content to a file",
          parameters: {
            type: "object",
            required: ["file_path", "content"],
            properties: {
              file_path: {
                type: "string",
                description: "The path of the file to write to"
              },
              content: {
                type: "string",
                description: "The content to write to the file"
              }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "Bash",
          description: "Execute a shell command",
          parameters: {
            type: "object",
            required: ["command"],
            properties: {
              command: {
                type: "string",
                description: "The command to execute"
              }
            }
          }
        }
      }
    ],
  });

    //Este mensaje es el que devuelve el modelo
    messages.push({
      role: "assistant",
      content: response.choices[0].message.content,
      tool_calls: response.choices[0].message.tool_calls
    });
    
    for (const toolCall of response.choices[0].message.tool_calls || []) {
      if (toolCall.type === "function") {
        const args = JSON.parse(toolCall.function.arguments);
        if (toolCall.function.name === "Read") {
          const fileContent = fs.readFileSync(args.file_path, "utf-8");
          messages.push(
            { 
              role: "tool",
              content: fileContent,
              tool_call_id: toolCall.id
            }
          );
        } else if (toolCall.function.name === "Write") {
          fs.writeFileSync(args.file_path, args.content);
          messages.push(
            { 
              role: "tool", 
              content: args.content, 
              tool_call_id: toolCall.id 
            }
          );
        } else if (toolCall.function.name === "Bash") {
          // Ejecutar el comando y capturar la salida. El metodo exec retorna lo siguiente:
          // - stdout: La salida estándar del comando
          // - stderr: La salida de error del comando
          // - status: El código de salida del comando
          // - signal: La señal que causó la terminación del proceso
          // La diferencia entre exec y execSync es que exec es asíncrono y execSync es síncrono lo que significa que execSync bloquea la ejecución del programa hasta que el comando termine y esto puede causar problemas de performance asi que es mejor usar exec, el mejor a utilizar en este caso es exec porque no bloquea la ejecución del programa.
          //Result: {"_events":{"close":[null],"error":[null]},"_eventsCount":2,"signalCode":null,"exitCode":null,"spawnfile":"/bin/sh","spawnargs":["/bin/sh","-c","ls -1 | grep -i readme"],"pid":46,"killed":false,"stdin":{"fd":null,"flags":"w","mode":438,"flush":false,"bytesWritten":0,"_events":{},"_writableState":{"highWaterMark":65536,"length":0,"corked":0,"writelen":0,"bufferedIndex":0,"pendingcb":0},"_eventsCount":null,"readable":false},"stdout":{"_events":{"close":[null],"data":[null]},"_readableState":{"highWaterMark":65536,"buffer":[],"bufferIndex":0,"length":0,"pipes":[],"awaitDrainWriters":null},"_eventsCount":null},"stderr":{"_events":{"close":[null],"data":[null]},"_readableState":{"highWaterMark":65536,"buffer":[],"bufferIndex":0,"length":0,"pipes":[],"awaitDrainWriters":null},"_eventsCount":null},"stdio":[{"fd":null,"flags":"w","mode":438,"flush":false,"bytesWritten":0,"_events":{},"_writableState":{"highWaterMark":65536,"length":0,"corked":0,"writelen":0,"bufferedIndex":0,"pendingcb":0},"_eventsCount":null,"readable":false},{"_events":{"close":[null],"data":[null]},"_readableState":{"highWaterMark":65536,"buffer":[],"bufferIndex":0,"length":0,"pipes":[],"awaitDrainWriters":null},"_eventsCount":null},{"_events":{"close":[null],"data":[null]},"_readableState":{"highWaterMark":65536,"buffer":[],"bufferIndex":0,"length":0,"pipes":[],"awaitDrainWriters":null},"_eventsCount":null}]} Para solucionar este problema, necesitamos capturar tanto stdout como stderr desde el comando para obtener la salida completa del comando y se hace de la siguiente manera:
          const result = exec(args.command, { stdio: "pipe" , encoding: "utf8"} as any);
          console.log(`Result: ${JSON.stringify(result)}`);
          //Capture tanto stdout como stderr desde el comando
          const output = (result.stdout?.toString() || "") + (result.stderr?.toString() || "");
          console.log(`Output: ${output}`);
          //Devuelve la salida del comando (o un mensaje de error si falló) al modelo como un mensaje de herramienta
          //Por ejemplo, si el comando es rm README_old.md, ejecútelo y devuelva el resultado (que estará vacío si tiene éxito).
          console.error(`Command: ${args.command}`);
          console.log(`message: ${JSON.stringify(messages)}`);
          messages.push(
            { 
              role: "tool", 
              content: output, 
              tool_call_id: toolCall.id 
            }
          );
        }
      }
    }


    if (!response.choices[0].message.tool_calls || response.choices[0].message.tool_calls.length === 0) {
      const content = response.choices[0].message.content;
      console.log(content);
      break;
    }
  }



  console.error("Logs from your program will appear here!");

}

main();
