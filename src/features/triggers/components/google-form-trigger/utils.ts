export const generateGoogleFormScript = (webhookUrl: string) => `/**
 * Linkly — Google Form webhook.
 * Works whether the script is attached to the Form or to the response Spreadsheet.
 *
 * How to attach the trigger:
 *   1. Save this script (disk icon).
 *   2. Click the clock icon (Triggers) in the left sidebar.
 *   3. Add Trigger:
 *      - Function:      onFormSubmit
 *      - Event source:  From form  (or "From spreadsheet" if script is in the sheet)
 *      - Event type:    On form submit
 *   4. Approve the authorization prompt.
 *
 * Do NOT click "Run" in the editor — it has no event data and will throw.
 */
function onFormSubmit(e) {
  var WEBHOOK_URL = ${JSON.stringify(webhookUrl)};

  if (!e) {
    Logger.log('No event object. This script must be triggered by a real form submission, not by "Run" in the editor.');
    return;
  }

  var payload = {
    formId: null,
    formTitle: null,
    responseId: null,
    timestamp: new Date().toISOString(),
    respondentEmail: null,
    responses: {}
  };

  // Path A: Form-bound trigger (event has e.response)
  if (e.response && typeof e.response.getItemResponses === 'function') {
    var formResponse = e.response;
    var itemResponses = formResponse.getItemResponses();
    var responses = {};
    for (var i = 0; i < itemResponses.length; i++) {
      var r = itemResponses[i];
      responses[r.getItem().getTitle()] = r.getResponse();
    }

    payload.formId = e.source ? e.source.getId() : null;
    payload.formTitle = e.source ? e.source.getTitle() : null;
    payload.responseId = formResponse.getId();
    payload.timestamp = formResponse.getTimestamp();
    try { payload.respondentEmail = formResponse.getRespondentEmail(); } catch (err) { /* form doesn't collect email */ }
    payload.responses = responses;
  }
  // Path B: Spreadsheet-bound form-submit trigger (event has e.namedValues / e.values)
  else if (e.namedValues) {
    var named = {};
    Object.keys(e.namedValues).forEach(function (key) {
      var arr = e.namedValues[key];
      // namedValues is always an array; flatten single-value arrays
      named[key] = Array.isArray(arr) && arr.length === 1 ? arr[0] : arr;
    });

    payload.formTitle = (e.source && typeof e.source.getName === 'function') ? e.source.getName() : null;
    payload.responses = named;
    // A "Email Address" column appears when the form collects emails
    if (named['Email Address']) payload.respondentEmail = named['Email Address'];
    if (named['Email']) payload.respondentEmail = named['Email'];
  }
  else {
    Logger.log('Unsupported event shape. e = ' + JSON.stringify(e));
    return;
  }

  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  var res = UrlFetchApp.fetch(WEBHOOK_URL, options);
  var status = res.getResponseCode();
  if (status !== 200) {
    throw new Error('Linkly webhook failed (HTTP ' + status + '). Check the tunnel and Linkly logs.');
  }
  if (JSON.parse(res.getContentText()).success !== true) {
    throw new Error('Linkly did not confirm the submission.');
  }
  Logger.log('Linkly accepted the form submission. Check Inngest Runs for delivery.');
}`;
