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

  const response = await client.chat.completions.create({
    model: "anthropic/claude-haiku-4.5",
    messages: [{ role: "user", content: prompt }],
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
    ],
  });

  //Obtenga el mensaje de la primera opción y luego extraiga la primera llamada de herramienta de la tool_calls array.
  const message = response.choices[0].message;
  const toolCall = message.tool_calls?.[0];
  //Lea el nombre de la función para determinar qué herramienta ejecutar.
  const functionName = toolCall?.type === "function" ? toolCall.function.name : null;
  //Analice los argumentos de la función como una cadena JSON para obtener los parámetros.
  const functionArgs = toolCall?.type === "function" ? toolCall.function.arguments : null;
  //Su programa debe realizar la acción solicitada. Para el Read herramienta, utilice la biblioteca del sistema de archivos de su idioma para leer el archivo solicitado file_path.
  const executeTool = () => {
    if (functionName === "Read") {
      // TODO: Implement file reading logic here
      const args = JSON.parse(functionArgs as string);
      const fileContent = fs.readFileSync(args.file_path, "utf-8");
      // Imprima el resultado de la ejecución de la herramienta. Para el Read herramienta, imprima el contenido del archivo sin procesar directamente en stdout (solo el contenido, sin etiquetas ni formato).
      console.log(fileContent);
    }
  };

  if (!response.choices || response.choices.length === 0) {
    throw new Error("no choices in response");
  }

  // You can use print statements as follows for debugging, they'll be visible when running tests.
  console.error("Logs from your program will appear here!");

  // TODO: Uncomment the lines below to pass the first stage
  if(message.tool_calls && message.tool_calls.length > 0) {
    executeTool();
  } else {
    console.log(response.choices[0].message.content);
  }
}

main();
