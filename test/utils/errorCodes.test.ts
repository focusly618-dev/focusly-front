import { beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import {
  CodedError,
  getErrorCode,
  getFriendlyErrorMessage,
  httpErrorFrom,
} from '@/utils/errors';
import { extractStreamError, parseLuminaActions } from '@/utils/lumina/lumina';

beforeEach(async () => {
  await i18n.changeLanguage('es');
});

describe('errors with a code', () => {
  it('a GraphQL error is read by its code, in the user language', async () => {
    const error = {
      graphQLErrors: [
        {
          message: 'Canvas data is too large',
          extensions: { code: 'canvas_too_large' },
        },
      ],
    };
    expect(getFriendlyErrorMessage(error)).toBe(
      i18n.t('errors.canvasTooLarge'),
    );
    await i18n.changeLanguage('en');
    expect(getFriendlyErrorMessage(error)).toBe(
      'This canvas is too large to save. Remove some elements or images.',
    );
  });

  it('a REST answer is read by its code, not by its Spanish text', () => {
    const error = {
      isAxiosError: true,
      request: {},
      response: {
        status: 409,
        data: { detail: 'Ya tienes Focusly Pro.', code: 'already_pro' },
      },
    };
    expect(getErrorCode(error)).toBe('already_pro');
    expect(getFriendlyErrorMessage(error)).toBe(i18n.t('errors.alreadyPro'));
  });

  it('an unexpected error keeps the screen own message', () => {
    const error = new CodedError('Internal Server Error', 'internal', 500);
    expect(getFriendlyErrorMessage(error, 'No se pudo crear la tarea')).toBe(
      'No se pudo crear la tarea',
    );
    expect(getFriendlyErrorMessage(error)).toBe(i18n.t('errors.generic'));
  });

  it('without a code, the status still says something useful', () => {
    expect(
      getFriendlyErrorMessage(new CodedError('nope', undefined, 403)),
    ).toBe(i18n.t('errors.forbidden'));
  });

  it('never shows the raw text of an unknown error', () => {
    const raw = '(psycopg) relation "tasks" does not exist';
    expect(getFriendlyErrorMessage(new Error(raw))).not.toContain('psycopg');
  });
});

describe('httpErrorFrom', () => {
  it('keeps the code and status of a fetch answer', async () => {
    const response = new Response(
      JSON.stringify({
        detail: 'Messages array cannot be empty',
        code: 'empty_message',
      }),
      { status: 400 },
    );
    const error = await httpErrorFrom(response);
    expect(error.code).toBe('empty_message');
    expect(error.status).toBe(400);
    expect(getFriendlyErrorMessage(error)).toBe(i18n.t('errors.emptyMessage'));
  });

  it('reads the code of a plan limit answer too', async () => {
    const response = new Response(
      JSON.stringify({ detail: { code: 'pro_required' } }),
      { status: 402 },
    );
    expect((await httpErrorFrom(response)).code).toBe('pro_required');
  });

  it('copes with a body that is not JSON', async () => {
    const error = await httpErrorFrom(
      new Response('Bad gateway', { status: 502 }),
    );
    expect(error.status).toBe(502);
    expect(error.code).toBeUndefined();
  });
});

describe('errors inside a Lumina reply', () => {
  it('the marker never reaches the text', () => {
    expect(extractStreamError('Hola[[LUMINA_ERROR:incomplete]]')).toEqual({
      text: 'Hola',
      errorCode: 'incomplete',
    });
  });

  it('a marker still arriving is hidden while it streams', () => {
    expect(extractStreamError('Hola [[LUMINA_ERR').text).toBe('Hola ');
    expect(extractStreamError('Hola [[LUMINA_ERROR:overl').text).toBe('Hola ');
  });

  it('ordinary brackets are left alone', () => {
    expect(extractStreamError('Un enlace [aquí]').text).toBe(
      'Un enlace [aquí]',
    );
  });

  it('the reply shows the notice in the user language', async () => {
    await i18n.changeLanguage('en');
    const { cleanText, hasPendingAction } = parseLuminaActions(
      'Here is the plan[[LUMINA_ERROR:incomplete]]',
    );
    expect(cleanText).toBe(
      "Here is the plan\n\n⚠️ Lumina couldn't finish this reply. Try again in a moment.",
    );
    expect(hasPendingAction).toBe(false);
  });

  it('a reply that was only an error is only the notice', () => {
    const { cleanText } = parseLuminaActions('[[LUMINA_ERROR:overloaded]]');
    expect(cleanText).toBe(`⚠️ ${i18n.t('errors.stream.overloaded')}`);
  });

  it('a cut inside an action tag still shows the notice', () => {
    const { cleanText, hasPendingAction } = parseLuminaActions(
      'Voy a crearla [ACTION:CREATE_TASK {"title": "Estu[[LUMINA_ERROR:incomplete]]',
    );
    expect(cleanText).toContain(i18n.t('errors.stream.incomplete'));
    expect(hasPendingAction).toBe(false);
  });
});
