import * as http from "http";
import * as https from "https";
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig, AxiosResponse } from "axios";

import { getVersion } from "./metadata";
import { HTTPMethod, RequestOptions, Response } from "./requests";
import { ConnectError } from "./utils/error";

/**
 * The default Request Client used by the SDK if customer does not
 * provide their own client.
 */
export class HTTPClient implements IRequestClient {
    public defaultTimeout = 15000; // 15 seconds

    public readonly defaultHeaders = {
        "content-type": "application/json",
        "user-agent": `connect-sdk-js/${getVersion()}`,
    };

    private axios: AxiosInstance;

    public constructor(conf?: ClientConfig) {
        this.axios = this.initAxios(conf);
    }

    public async request(
        method,
        url,
        opts: ClientRequestOptions,
    ): Promise<Response> {
        const requestCfg = {
            method,
            url,
            timeout: opts.timeout,
            data: opts.data,
            params: opts.params,
            headers: Object.assign({}, this.defaultHeaders, opts.headers, {
                authorization: `Bearer ${opts.authToken}`,
            }),
            responseType: opts.responseType,
        } as AxiosRequestConfig;

        const response = await this.axios.request(requestCfg);
        return { status: response.status, data: response.data } as Response;
    }

    /**
     * Factory helper that sets up axios with settings relevant to the connector.
     *
     * @param {ClientConfig} conf
     */
    private initAxios(conf: ClientConfig): AxiosInstance {
        conf = conf || {};
        const axiosConfig = {
            timeout: conf.timeout || this.defaultTimeout,
            headers: this.defaultHeaders,
        } as AxiosRequestConfig;

        const isLocalhost = conf.serverURL && new URL(conf.serverURL).hostname === "localhost";
        if (conf.keepAlive || isLocalhost) {
            const options = {
                keepAlive: conf.keepAlive,
                // Try both loopback addresses when only one accepts connections.
                autoSelectFamily: isLocalhost ? true : undefined,
            };
            axiosConfig.httpsAgent = new https.Agent(options);
            axiosConfig.httpAgent = new http.Agent(options);
        }

        const axiosInstance = axios.create(axiosConfig);

        axiosInstance.interceptors.response.use(
            (response) => response,
            // eslint-disable-next-line @typescript-eslint/promise-function-async
            (error) => {
                maskAuthorizationHeader(error);
                if (error.response && error.response.data) {
                    return Promise.reject(toConnectError(error.response, error.message));
                } else {
                    return Promise.reject(error);
                }
            },
        );

        return axiosInstance;
    }
}

export interface IRequestClient {
    defaultTimeout: number;

    /**
     * Instructs client to send an HTTP request with provided configuration.
     *
     * @param {HTTPMethod} method
     * @param {string} url Full url, including path, of request destination
     * @param {ClientRequestOptions} opts
     * @returns {Promise<Response>}
     */
    request(
        method: HTTPMethod,
        url: string,
        opts: ClientRequestOptions,
    ): Promise<Response>;
}

export interface ClientConfig {
    serverURL?: string;
    keepAlive?: boolean;
    timeout?: number;
}

export interface ClientRequestOptions extends RequestOptions {
    authToken: string;
}

/**
 * Turns an axios error that has a response body into a ConnectError.
 * Connect's body is `{status, message}`. Any other body (e.g. HTML from
 * a proxy) falls back to the HTTP status and axios's message.
 *
 * @param {AxiosResponse} response The error response from axios
 * @param {string} fallbackMessage Message to use when the body has none
 */
function toConnectError(response: AxiosResponse, fallbackMessage: string): ConnectError {
    const data: unknown = response.data;

    if (data && typeof data === "object") {
        const body = data as { status?: unknown; message?: unknown };
        if (typeof body.message === "string") {
            const status = typeof body.status === "number" ? body.status : response.status;
            return new ConnectError(status, body.message);
        }
    }

    return new ConnectError(response.status, fallbackMessage);
}

function maskAuthorizationHeader(error: AxiosError) {
    // mask the authorization header in the error config
    const token = error?.config?.headers["authorization"];
    if (token) {
        error.config.headers["authorization"] = "[REDACTED]";
    }

    // mask the authorization header in the request header
    if (error.request?._currentRequest?._header) {
        error.request._currentRequest._header =
            error.request._currentRequest._header.replaceAll(
                token,
                "[REDACTED]",
            );
    }
}
