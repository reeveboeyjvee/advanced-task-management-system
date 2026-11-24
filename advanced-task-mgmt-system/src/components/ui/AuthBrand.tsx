import appicon from '../../assets/images/appicon.png';

export default function AuthBrand() {
    return (
        <div className="auth-brand">
            <img src={appicon} alt="TaskHub Logo" className="auth-brand-logo" />
            <span aria-hidden="true">TaskHub</span>
        </div>
    );
}
