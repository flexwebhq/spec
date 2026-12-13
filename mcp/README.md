# mcp

MCP tool definitions exposed by every runtime: one file per tool with its name,
description and input/output JSON Schemas (2020-12). Tools mirror the REST API
operations in [`../openapi`](../openapi) and run with the calling user's
permissions.

Validation of tool definitions lands with the first tool definition.
