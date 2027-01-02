"""The HTML of an enquiry form, shared by the page generators. The behaviour is in /enquiry.js.

support.js re-renders these pages with React, which drops a boolean attribute written without a value, so every
one is written as required="required". React would also lock a field given checked or value, so enquiry.js
ticks the data-default choice and text fields are never pre-filled.
"""
import html

e = html.escape
TERMS = '<a class="tsg-link" href="terms.html">terms of sale</a>'
PRIVACY = '<a class="tsg-link" href="privacy.html">privacy policy</a>'
SCRIPT = '<script src="/enquiry.js?v=1" defer></script>'


def q(text: str) -> str:
    return e(text, quote=True)


def _label(ident: str, label: str, required: bool) -> str:
    return f'<label for="{ident}" class="ah-3a5403">{e(label)}{"" if required else " (optional)"}</label>'


def field(ident: str, name: str, label: str, kind: str = "text", required: bool = True, auto: str = "off",
          rows: int = 0, options: list | None = None, max_len: int = 200, help_text: str = "") -> str:
    """help_text is a plain note under the box, tied to it for screen readers."""
    req = ' required="required"' if required else ""
    if help_text:
        req += f' aria-describedby="{ident}-help"'
    if options:
        opts = "".join(f'<option value="{q(o)}">{e(o or "Choose one")}</option>' for o in [""] + list(options))
        control = f'<select id="{ident}" name="{name}"{req} class="ah-0da9d5">{opts}</select>'
    elif rows:
        control = f'<textarea id="{ident}" name="{name}"{req} rows="{rows}" maxlength="5000" class="ah-759582"></textarea>'
    else:
        control = f'<input id="{ident}" type="{kind}" name="{name}"{req} maxlength="{max_len}" autocomplete="{auto}" class="ah-0da9d5"/>'
    return f'<div class="ah-7dde5e">{_label(ident, label, required)}{control}</div>' + (
        f'<p class="enq-note" id="{ident}-help">{e(help_text, quote=False)}</p>' if help_text else "")


def who(prefix: str, company: bool = True, email_label: str = "Work email", company_label: str = "Company") -> str:
    out = (field(f"{prefix}-name", "name", "Name", auto="name")
           + field(f"{prefix}-email", "email", email_label, "email", auto="email"))
    return out + (field(f"{prefix}-company", "company", company_label, auto="organization") if company else "")


def form(path: str, product: str, body: str, button: str, terms: str = "", done: str = "") -> str:
    """One card holding the form. terms is HTML shown beside the button."""
    extra = f' data-done="{q(done)}"' if done else ""
    return f"""<div class="ah-25da09 ah-enquiry">
        <form class="contact-form enq" method="post" action="/api/contact" data-enquiry data-path="{path}" data-product="{q(product)}"{extra}>
          <div class="ah-445bbb" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"/></label></div>
          {body}
          <div class="enq-ts ah-7dde5e" data-turnstile></div>
          <p class="ah-form-error" role="alert" data-enquiry-err></p>
          {terms}
          <button type="submit" class="ah-btn-ring"><span class="ah-ring-spin"></span><span class="ah-btn-face">{e(button)} →</span></button>
        </form>
      </div>"""


def note(inner: str, when: str = "") -> str:
    """A short paragraph in a form. inner is HTML; when limits it to one choice (see enquiry.js)."""
    cond = f' data-when="{q(when)}"' if when else ""
    return f'<p class="enq-note"{cond}>{inner}</p>'


def below() -> str:
    """The second choice under a form."""
    return (f'<p class="tsg-note">Prefer email? Write to <a class="tsg-link" href="mailto:hello@arithim.com">hello@arithim.com</a>. '
            f'What you send is used to reply to you. See the {PRIVACY}.</p>')
