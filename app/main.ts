import OpenAI from "openai";
import fs from "fs";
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
      const args = JSON.parse(toolCall.type === "function" ? toolCall.function.arguments : "");
      const fileContent = fs.readFileSync(args.file_path, "utf-8");

      messages.push(
        {
          role: "tool",
          content: fileContent,
          tool_call_id: toolCall.id
        }
      );
    }
    
    //Analice los argumentos para extraer el file_path y content
    for (const toolCall of response.choices[0].message.tool_calls || []) {
      if (toolCall.type === "function" && toolCall.function.name === "Write") {
        const args = JSON.parse(toolCall.function.arguments);
        //Verifique si el archivo existe
        const fileExists = fs.existsSync(args.file_path);
        if (!fileExists) {
          fs.writeFileSync(args.file_path, "");
        }
        //Si el archivo existe, sobrescríbalo con el nuevo contenido
        const fileContent = fs.readFileSync(args.file_path, "utf-8");
        if (fileContent !== args.content) {
          fs.writeFileSync(args.file_path, args.content);
        }
        //Agregue el resultado a los mensajes como un mensaje de herramienta (como con Read)
        messages.push(
          {
            role: "tool",
            content: fileContent,
            tool_call_id: toolCall.id
          }
        );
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
