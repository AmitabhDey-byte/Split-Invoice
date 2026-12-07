export const policyDate = 'December 6, 2026';

export const policies = {
  '/privacy': {
    title: 'Privacy Policy',
    intro: 'How SplitInvoice handles account information, project records, and Stellar testnet activity.',
    sections: [
      [
        'information',
        'Information we receive',
        [
          'When you create an account, we collect your name, email address, and password. We store a password hash. If you open a sample workspace, we create a temporary session without asking for your name or email.',
          'A workspace owner enters client and project details, collaborator names and roles, milestone dates, and split amounts. SplitInvoice generates the test wallets and logs approvals, revisions, and receipts. If you receive a review link, the workspace owner is the source of your name and role.',
          'The service uses request information such as IP addresses, request paths, and error identifiers to protect and troubleshoot the app. If you email us, we receive your message and the address you use to send it.',
        ],
      ],
      [
        'use',
        'How we use it',
        [
          'We use this information to run accounts and workspaces, show the right payment plan to each participant, record approvals, settle test payments, respond to requests, and detect abuse or diagnose errors.',
          'Create or share projects using only information you have permission to provide. Sample names and project details are sufficient to try the testnet workflow.',
        ],
      ],
      [
        'sharing',
        'Who can see it',
        [
          'The workspace owner can see their projects and their approval and payment history. Anyone with a working review or checkout link can see that milestone’s split, collaborator names, roles, and public test wallet addresses. A link can be forwarded, so share it carefully and ask the owner to replace it if needed.',
          'Hosted deployments can use Render for hosting, Neon for database storage, and Upstash for rate limiting. Upstash receives hashed identifiers used to count requests. Your browser also requests typefaces from Google Fonts.',
          'When you submit a test payment, SplitInvoice sends a signed transaction to Stellar Horizon. Testnet addresses, amounts, the transaction memo, and ledger details are visible to anyone who looks up the transaction. SplitInvoice’s transaction memo contains a milestone reference and revision. Public explorers may retain copies independently.',
        ],
      ],
      [
        'help-assistant',
        'Help Assistant',
        [
          'The assistant searches the public SplitInvoice help articles. When Gemini is enabled and you send a question, the service may send that question, up to three recent questions, and relevant help excerpts to Google Gemini to generate an answer. The assistant has no access to your workspace records.',
          'SplitInvoice does not save chat messages in its database, cookies, or browser storage. The page keeps the conversation in memory until you clear it or leave the Help page. Google processes submitted text under its Gemini API terms. Keep personal information, passwords, wallet keys, and confidential project details out of chat.',
        ],
      ],
      [
        'storage',
        'Cookies and retention',
        [
          'SplitInvoice sets a session cookie to keep you signed in. Standard sessions expire after 24 hours by default, and sample workspace sessions expire after four hours. Signing out clears the browser cookie and revokes the active session. This app uses no advertising or analytics cookies.',
          'The cookie choice (split_cookie_choice_v2) lasts 180 days and records whether you accepted or rejected optional cookies. If you accept, SplitInvoice can save your color theme (split_color_theme) and the Help Assistant’s open or minimized state (split_help_panel) for up to 30 days. You can reopen Cookie settings at any time. Rejecting optional cookies clears both saved preferences. You can still switch themes, sign in, and use Help.',
          'Session and share link expiry controls access. The app keeps project and activity records in its database until the operator removes them. Hosting logs and backups may follow separate retention settings. Removing an app record does not remove copies of a testnet transaction held by the network or explorers.',
        ],
      ],
      [
        'choices',
        'Your choices and requests',
        [
          'You can sign out, clear the session cookie, or ask the workspace owner to replace a shared link. Contact the operator to request access, correction, or deletion of personal information. The operator may need to verify your identity before acting on a request.',
          'Depending on your location, you may also have the right to restrict or object to some uses, obtain a copy of your information, or complain to your local data protection authority.',
        ],
      ],
    ],
  },
  '/terms': {
    title: 'Terms of Use',
    intro: 'What to expect when you use a SplitInvoice workspace, review a milestone, or run a test payment.',
    sections: [
      [
        'scope',
        'Using the preview',
        [
          'These terms cover the SplitInvoice website, workspace, collaborator review links, and checkout. Use the preview to evaluate the workflow with project information you are authorized to share.',
          'Checkout runs on Stellar testnet using SPLITUSD, a demo asset with no monetary value. Keep real funds, payment credentials, and private wallet keys out of the preview. SplitInvoice provides no real-money checkout, escrow, or dispute resolution.',
        ],
      ],
      [
        'responsibilities',
        'Accounts, links, and project details',
        [
          'Keep your sign-in details and assigned links secure. Workspace owners choose who receives links and can replace them if they are forwarded. Use only accounts, projects, and links you are authorized to access.',
          'You keep your rights in the content you add. You allow SplitInvoice to store, process, and display that content as needed to run the workspace and the links you share. Enter accurate information and respect the rights and privacy of the people you add.',
        ],
      ],
      [
        'settlement',
        'Approvals and test payments',
        [
          'An approval confirms the displayed amount and receiving wallet for that revision. Changing a split clears the previous approvals. Check the current revision and amounts before approving or paying.',
          'SplitInvoice records the workflow. It does not decide whether work was completed or what a collaborator is owed under a separate agreement. A testnet receipt shows that a test transaction settled. It does not establish a real-world payment.',
        ],
      ],
      [
        'acceptable-use',
        'Acceptable use',
        [
          'Use SplitInvoice lawfully. Do not impersonate another participant, misuse access links, submit harmful material, or interfere with service availability or security. The operator may suspend access where necessary to address misuse or protect the service.',
        ],
      ],
      [
        'availability',
        'Availability and changes',
        [
          'The preview may change, become unavailable, or lose access to historical testnet data. Keep a separate record of any project details you need. The operator may update these terms and will update the date on this page when it does.',
          'These terms do not limit rights you have under applicable law.',
        ],
      ],
    ],
  },
};
