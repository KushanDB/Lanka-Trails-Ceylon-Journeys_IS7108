# SOAP Partner Service – Documentation

The **PartnerTravelService** simulates an external travel provider. It is an independent Node.js process with its own `package.json`, port, `.env`, database user and WSDL. The Express backend calls it as a SOAP client (`backend/src/services/soapClient.js`, see `docs/api-documentation.md` §5); the browser never talks to it.

> All data is **simulated** sample data (see `docs/database-design.md` §5).

## 1. Quick facts

| Item | Value |
|---|---|
| Endpoint | `http://localhost:8000/partner` (port = `SOAP_PORT` in `soap-service/.env`) |
| WSDL | `http://localhost:8000/partner?wsdl` (file: `soap-service/wsdl/partner-service.wsdl`) |
| SOAP version | SOAP 1.1 over HTTP |
| WSDL style | document/literal |
| Target namespace | `urn:is7108:tourism-partner` |
| Operations | `CheckAvailability`, `GetQuotation` |
| Database | `tourism_partner_db`, read-only user `tourism_partner_user` |
| Start | `scripts\start-soap.bat` or `cd soap-service` → `npm start` |
| Tests | `cd soap-service` → `npm test` (35 tests) |
| Library | [`soap`](https://github.com/vpulim/node-soap) 1.14.2 (MIT), hosted on Express 5 |

## 2. Why the `soap` (node-soap) library

It was chosen after a compatibility test (Phase 2), which confirmed it can:

- serve our hand-written WSDL and generate SOAP XML responses from it;
- call a JavaScript function for each WSDL operation;
- send SOAP 1.1 faults with a `<detail>` element and HTTP 500;
- act as a **client** built from the WSDL (needed by Express in Phase 3).

The test also found weaknesses. The service works around them:

| Problem found | How it is handled |
|---|---|
| `xsd:date` inputs become JavaScript `Date` objects in local time, so invalid dates can't be detected | `customDeserializer` keeps `date` and `int` values as raw text; `src/validation.js` checks them exactly |
| Faults are sent with HTTP 200 by default | Every fault sets `statusCode: 500` (`src/soap/faults.js`) |
| Malformed XML / unknown operations produce non-standard faults or **plain-text stack traces with file paths** | `src/soap/requestGuard.js` parses the XML with `sax` (strict) *before* node-soap and returns a clean `INVALID_REQUEST` fault; `returnFault: true` is a second safety net |
| An unexpected error's message (e.g. a DB error) is copied into the fault | Every operation is wrapped by `safe()` in `src/soap/partnerService.js`, which logs the details on the server and returns a generic `INTERNAL_ERROR` |
| The SOAP route is added asynchronously, after the WSDL is parsed | The server reports "ready" only in node-soap's `callback` |

## 3. WSDL structure

`soap-service/wsdl/partner-service.wsdl` contains the five WSDL 1.1 parts, which you can point to in the demo:

| WSDL element | What ours defines |
|---|---|
| `<types>` | XML Schema: `TravelQuery` (serviceCode, travelDate, travellerCount); request/response elements for both operations; `PartnerFault` |
| `<message>` | `CheckAvailabilityInput/Output`, `GetQuotationInput/Output`, `PartnerFaultMessage` |
| `<portType>` | `PartnerTravelPortType` with the two operations, each with input, output and fault |
| `<binding>` | `PartnerTravelBinding`: SOAP over HTTP, `style="document"`, `use="literal"`, `soapAction` per operation |
| `<service>` | `PartnerTravelService` → port `PartnerTravelPort` → `<soap:address location="http://localhost:8000/partner"/>` |

At startup the server replaces the port in `<soap:address>` with the real `SOAP_PORT`, so the served WSDL always matches the running endpoint.

## 4. Operations

### 4.1 CheckAvailability

| Input | Type | Rule |
|---|---|---|
| `serviceCode` | string | e.g. `SVC-SIG-2D`; must exist in partner inventory |
| `travelDate` | date | `YYYY-MM-DD`, a real calendar date, not in the past |
| `travellerCount` | int | whole number 1–100 |

| Output | Type | Meaning |
|---|---|---|
| `available` | boolean | `true` if `availableCapacity >= travellerCount` |
| `availableCapacity` | int | places left on that date (0 if none) |
| `serviceCode`, `travelDate`, `travellerCount` | | echoed back |
| `message` | string | human-readable explanation |

"Not available" (too few places, sold out, no departure that day) is a **normal response**, not a fault.

### 4.2 GetQuotation

Same inputs. Looks up the active rate where `valid_from <= travelDate <= valid_to`.

| Output | Type | Meaning |
|---|---|---|
| `quoteReference` | string | `Q-<YYYYMMDD>-<6 hex>`, new for every call |
| `serviceCode`, `travelDate`, `travellerCount` | | echoed back |
| `unitPrice` | decimal | price per person |
| `totalPrice` | decimal | `unitPrice × travellerCount` (calculated in whole cents, so no rounding errors) |
| `currency` | string | `LKR` |
| `validUntil` | dateTime | 15 minutes after the quote was issued (UTC) |

Important limits, stated honestly:
- `GetQuotation` **prices** a trip only. It does not check capacity (that is `CheckAvailability`'s job).
- The quote is **not stored or reserved**: the partner DB user is read-only. `quoteReference` and `validUntil` are informational. Express must re-check availability and price before creating a booking (plan §5.7 step 9).

### 4.3 Faults

Every fault is HTTP **500**, SOAP 1.1 shaped, and carries a `PartnerFault` in `<detail>`:

| errorCode | faultcode | When |
|---|---|---|
| `INVALID_REQUEST` | `soap:Client` | empty body, not well-formed XML, not a SOAP envelope, unknown operation |
| `UNKNOWN_SERVICE_CODE` | `soap:Client` | badly formatted or unknown service code |
| `INVALID_DATE` | `soap:Client` | not `YYYY-MM-DD`, impossible date (e.g. 2027-02-30), or in the past |
| `INVALID_TRAVELLER_COUNT` | `soap:Client` | missing, not a whole number, < 1 or > 100 |
| `RATE_NOT_FOUND` | `soap:Server` | no active rate covers the travel date (GetQuotation) |
| `INTERNAL_ERROR` | `soap:Server` | unexpected problem, e.g. database down. Details are logged on the server only |

## 5. Real request / response examples

Captured from the running service on **2026-12-02** (`curl` against `http://localhost:8000/partner`). Responses are shown re-indented; the server sends them on one line.

### 5.1 CheckAvailability – available

Request (`soap-service/samples/check-availability-request.xml`), header `SOAPAction: "urn:is7108:tourism-partner#CheckAvailability"`:

```xml
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:par="urn:is7108:tourism-partner">
  <soapenv:Header/>
  <soapenv:Body>
    <par:CheckAvailabilityRequest>
      <par:serviceCode>SVC-SIG-2D</par:serviceCode>
      <par:travelDate>2027-02-15</par:travelDate>
      <par:travellerCount>2</par:travellerCount>
    </par:CheckAvailabilityRequest>
  </soapenv:Body>
</soapenv:Envelope>
```

Response – HTTP 200:

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="urn:is7108:tourism-partner">
  <soap:Body>
    <CheckAvailabilityResponse xmlns="urn:is7108:tourism-partner">
      <available>true</available>
      <availableCapacity>20</availableCapacity>
      <serviceCode>SVC-SIG-2D</serviceCode>
      <travelDate>2027-02-15</travelDate>
      <travellerCount>2</travellerCount>
      <message>20 place(s) available on 2027-02-15.</message>
    </CheckAvailabilityResponse>
  </soap:Body>
</soap:Envelope>
```

### 5.2 CheckAvailability – insufficient capacity (2027-01-05, 3 travellers)

Response – HTTP 200:

```xml
<CheckAvailabilityResponse xmlns="urn:is7108:tourism-partner">
  <available>false</available>
  <availableCapacity>2</availableCapacity>
  <serviceCode>SVC-SIG-2D</serviceCode>
  <travelDate>2027-01-05</travelDate>
  <travellerCount>3</travellerCount>
  <message>Only 2 place(s) left on 2027-01-05; 3 requested.</message>
</CheckAvailabilityResponse>
```

### 5.3 GetQuotation – valid

Request (`soap-service/samples/get-quotation-request.xml`) is the same as 5.1 but with `<par:GetQuotationRequest>` and `SOAPAction: "urn:is7108:tourism-partner#GetQuotation"`.

Response – HTTP 200:

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="urn:is7108:tourism-partner">
  <soap:Body>
    <GetQuotationResponse xmlns="urn:is7108:tourism-partner">
      <quoteReference>Q-20261202-A91966</quoteReference>
      <serviceCode>SVC-SIG-2D</serviceCode>
      <travelDate>2027-02-15</travelDate>
      <travellerCount>2</travellerCount>
      <unitPrice>28000.00</unitPrice>
      <totalPrice>56000.00</totalPrice>
      <currency>LKR</currency>
      <validUntil>2026-12-02T10:14:35.334Z</validUntil>
    </GetQuotationResponse>
  </soap:Body>
</soap:Envelope>
```

### 5.4 Fault – no rate for the date (GetQuotation, 2027-10-15)

Response – HTTP 500:

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="urn:is7108:tourism-partner">
  <soap:Body>
    <soap:Fault>
      <faultcode>soap:Server</faultcode>
      <faultstring>No price is available for SVC-SIG-2D on 2027-10-15.</faultstring>
      <detail>
        <PartnerFault xmlns="urn:is7108:tourism-partner">
          <errorCode>RATE_NOT_FOUND</errorCode>
          <message>No price is available for SVC-SIG-2D on 2027-10-15.</message>
        </PartnerFault>
      </detail>
    </soap:Fault>
  </soap:Body>
</soap:Envelope>
```

### 5.5 Fault – invalid traveller count (0)

Response – HTTP 500:

```xml
<soap:Fault>
  <faultcode>soap:Client</faultcode>
  <faultstring>travellerCount must be between 1 and 100 (received 0).</faultstring>
  <detail>
    <PartnerFault xmlns="urn:is7108:tourism-partner">
      <errorCode>INVALID_TRAVELLER_COUNT</errorCode>
      <message>travellerCount must be between 1 and 100 (received 0).</message>
    </PartnerFault>
  </detail>
</soap:Fault>
```

### 5.6 Fault – not a SOAP envelope (body `<hello/>`)

Response – HTTP 500 (sent by the request guard):

```xml
<soap:Fault>
  <faultcode>soap:Client</faultcode>
  <faultstring>Request is not a SOAP envelope (missing Envelope or Body).</faultstring>
  <detail>
    <PartnerFault xmlns="urn:is7108:tourism-partner">
      <errorCode>INVALID_REQUEST</errorCode>
      <message>Request is not a SOAP envelope (missing Envelope or Body).</message>
    </PartnerFault>
  </detail>
</soap:Fault>
```

## 6. Trying it yourself

1. Start MySQL in XAMPP, then run `scripts\start-soap.bat`.
2. Open `http://localhost:8000/partner?wsdl` in a browser to see the WSDL.
3. Send a request:
   - **Postman:** import `postman/tourism-platform.postman_collection.json` and use the folder *SOAP partner service (direct)*.
   - **curl** (from the project folder):
     ```bat
     curl -H "Content-Type: text/xml; charset=utf-8" -H "SOAPAction: \"urn:is7108:tourism-partner#GetQuotation\"" --data-binary @soap-service\samples\get-quotation-request.xml http://localhost:8000/partner
     ```
4. With `SOAP_LOG_XML=true` in `soap-service/.env`, the service window prints every SOAP request and response, nicely indented. This is useful for showing a real exchange in the demo. Requests rejected by the request guard are not printed there; the caller still receives the fault.

## 7. Code map

| File | Responsibility |
|---|---|
| `src/server.js` | Entry point: checks the DB, starts the server, prints the endpoint and WSDL URL |
| `src/app.js` | Express + node-soap setup, WSDL loading, XML console log |
| `src/soap/partnerService.js` | Maps WSDL service → port → operation to JS functions; `safe()` error wrapper |
| `src/soap/requestGuard.js` | Rejects malformed or non-SOAP requests before node-soap |
| `src/soap/faults.js` | Builds SOAP faults (`PartnerFault`) |
| `src/validation.js` | Checks serviceCode, travelDate, travellerCount |
| `src/operations/checkAvailability.js` | CheckAvailability logic |
| `src/operations/getQuotation.js` | GetQuotation logic and price calculation |
| `src/repositories/partnerRepository.js` | The only SQL (parameterized, read-only) |
| `tests/soap-service.test.js` | 35 automated tests |
