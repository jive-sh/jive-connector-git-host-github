import { connector } from "./connector";

export const { create, get, list, update, remove, archiveLink, sourceWriteAccess, dispatchLockPreparation, commitSource } = connector.resourceType("repository");
