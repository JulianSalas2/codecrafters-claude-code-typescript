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

  // const response = await client.chat.completions.create({
  //   model: "anthropic/claude-haiku-4.5",
  //   messages: [{ role: "user", content: prompt }],
  //   tools: [
  //     {
  //       type: "function",
  //       function: {
  //         name: "Read",
  //         description: "Read and return the contents of a file",
  //         parameters: {
  //           type: "object",
  //           properties: {
  //             file_path: {
  //               type: "string",
  //               description: "The path to the file to read",
  //             },
  //           },
  //           required: ["file_path"],
  //         },
  //       },
  //     },
  //   ],
  // });
  // //Obtenga el mensaje de la primera opción y luego extraiga la primera llamada de herramienta de la tool_calls array.
  // const message = response.choices[0].message;
  // const toolCall = message.tool_calls?.[0];
  // //Lea el nombre de la función para determinar qué herramienta ejecutar.
  // const functionName = toolCall?.type === "function" ? toolCall.function.name : null;
  // //Analice los argumentos de la función como una cadena JSON para obtener los parámetros.
  // const functionArgs = toolCall?.type === "function" ? toolCall.function.arguments : null;
  // //Su programa debe realizar la acción solicitada. Para el Read herramienta, utilice la biblioteca del sistema de archivos de su idioma para leer el archivo solicitado file_path.
  // const executeTool = () => {
  //   if (functionName === "Read") {
  //     // TODO: Implement file reading logic here
  //     const args = JSON.parse(functionArgs as string);
  //     const fileContent = fs.readFileSync(args.file_path, "utf-8");
  //     // Imprima el resultado de la ejecución de la herramienta. Para el Read herramienta, imprima el contenido del archivo sin procesar directamente en stdout (solo el contenido, sin etiquetas ni formato).
  //     console.log(fileContent);
  //   }
  // };

  //Ya tienes un historial de conversación inicial: el messages matriz con el mensaje del usuario. Ahora necesitas almacenar esta matriz para que pueda persistir en todas las iteraciones, ya que el bucle le agregará continuamente nuevos mensajes: [
  //   { "role": "user", "content": "Summarize the README for me." }
  // ]
  const messages:OpenAI.Chat.ChatCompletionMessageParam[] = [
    { role: "user", content: prompt }
  ];

  //Inicie el bucle con la misma solicitud de API que ya tiene (enviando su messages y especificaciones de herramientas para el modelo). La diferencia es que esta solicitud ahora se encuentra en un bucle, lo que le permite ejecutarse varias veces.
  //Esta peticion en codigo seria :
  /*
  const response = await openai.chat.completions.create({
    model: "claude-sonnet-4-5-20250929",
    messages: messages,
    tools: tools,
  });
  */
  //ahora iteramos sobre los mensajes el response.choices[0].message.content es el mensaje que devuelve el modelo
  while (true) {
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
    //  //Cualquiera que sea el mensaje que devuelva el modelo, agréguelo a su messages array. Si el modelo desea utilizar una herramienta, la respuesta contendrá una tool_calls matriz:
    messages.push({
      role: "assistant",
      content: response.choices[0].message.content || "",
      tool_calls: [
    {
      id: "call_abc123",
      type: "function",
      function: {
        name: "Read",
        arguments: "{\"file_path\": \"README.md\"}"
      }
    }
    ]
    });
    //Verifique la respuesta del modelo para ver si solicita utilizar alguna herramienta. Si hay llamadas a herramientas presentes:
    //a. Ejecute cada herramienta solicitada (pero no imprima su resultado en stdout).
    if (response.choices[0].message.tool_calls && response.choices[0].message.tool_calls.length > 0) {
      ////b. Agregue el resultado de cada llamada de herramienta a su messages array. El resultado de cada herramienta debe:
      // Tener el role campo establecido en "tool"
      // Haga referencia a la correspondiente tool_call_id
      // Incluya el resultado de la llamada a la herramienta como su content
      messages.push({
        role: "tool",
        content: "Tool executed successfully",
        tool_call_id: response.choices[0].message.tool_calls[0].id,
      });
    }
    //Continúe el bucle hasta que el modelo responda sin solicitar ninguna herramienta (cuando tool_calls falta o está vacío). En este punto, imprima el mensaje final content a stdout y salir.
    if (!response.choices[0].message.tool_calls || response.choices[0].message.tool_calls.length === 0) {
      const content = response.choices[0].message.content;
      console.log(content);
      break;
    }
  }


  // if (!response.choices || response.choices.length === 0) {
  //   throw new Error("no choices in response");
  // }

  // You can use print statements as follows for debugging, they'll be visible when running tests.
  console.error("Logs from your program will appear here!");

  // TODO: Uncomment the lines below to pass the first stage
  // if(response.choices[0].message.tool_calls && response.choices[0].message.tool_calls.length > 0) {
  //   executeTool();
  // } else {
  //   console.log(response.choices[0].message.content);
  // }
}

main();
