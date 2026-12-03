import { connector } from "./connector";

export const { create, get, list, update, remove, archiveLink, commitSource } = connector.resourceType("repository");
