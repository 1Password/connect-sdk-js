import { ERROR_MESSAGE } from "../constants";

/**
 * Shape of an error returned by the SDK.
 *
 * The SDK rejects with `ConnectError` instances, which implement this
 * interface. Use `instanceof ConnectError` to detect them.
 */
export interface HttpError {
    status: number;
    message: string;
}

/**
 * Error the SDK rejects with when Connect returns an error response,
 * or when a lookup by title finds no match or several matches.
 */
export class ConnectError extends Error implements HttpError {
    public status: number;

    public constructor(status: number, message: string) {
        super(message);
        this.status = status;

        // Error hides `message` from JSON. Re-add it as visible.
        Object.defineProperty(this, "message", {
            value: message,
            enumerable: true,
            writable: true,
            configurable: true,
        });
    }
}

// Set on the prototype so it shows in String(err) and stack traces
// without adding a `name` key to JSON output.
ConnectError.prototype.name = "ConnectError";

export class HttpErrorFactory {
    static noVaultsFoundByTitle(): HttpError {
        return {
            status: 404,
            message: ERROR_MESSAGE.NO_VAULTS_FOUND_BY_TITLE
        }
    }

    static multipleVaultsFoundByTitle(): HttpError {
        return {
            status: 400,
            message: ERROR_MESSAGE.MULTIPLE_VAULTS_FOUND_BY_TITLE
        }
    }

    static noItemsFoundByTitle(): HttpError {
        return {
            status: 404,
            message: ERROR_MESSAGE.NO_ITEMS_FOUND_BY_TITLE
        }
    }

    static multipleItemsFoundByTitle(): HttpError {
        return {
            status: 400,
            message: ERROR_MESSAGE.MULTIPLE_ITEMS_FOUND_BY_TITLE
        }
    }
}

export class ErrorMessageFactory {
    static noOTPFoundForItem(itemId = ""): string {
        return `${ERROR_MESSAGE.NO_OTP_FOR_THE_ITEM} ${itemId}`;
    }

    static noFileIdProvided(): string {
        return ERROR_MESSAGE.NO_FILE_ID_PROVIDED;
    }
}
